import { adminDb, FieldValue, requireStaff, hasStaffPermission } from '../_lib/firebase-admin.js';

const FINANCE_ROLES = ['super_admin', 'admin', 'finance_manager'];
const PAGE_LIMIT = 500;
const money = (value) => Number.isFinite(Number(value)) ? Number(value) : 0;
const safeId = (value) => typeof value === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value);
const send = (res, status, body) => res.status(status).json(body);
const toMillis = (value) => value?.toMillis?.() ?? (value?._seconds ? value._seconds * 1000 : (value?.seconds ? value.seconds * 1000 : 0));

async function notifyUser(userId, type, title, message) {
  await adminDb.collection('notifications').add({ userId, type: String(type).slice(0, 60), title: String(title).slice(0, 140), message: String(message).slice(0, 500), isRead: false, createdAt: FieldValue.serverTimestamp() });
}

async function audit(auth, action, collection, id, summary) {
  await adminDb.collection('admin_audit_logs').add({
    actorUid: auth.uid, actorEmail: auth.email, actorRole: auth.role,
    action, targetCollection: collection, targetId: id,
    summary: String(summary).slice(0, 500), createdAt: FieldValue.serverTimestamp(),
  });
}

async function getFinanceSnapshot() {
  const [paymentsSnap, ledgerSnap, subsSnap, walletsSnap, refundsSnap] = await Promise.all([
    adminDb.collection('payments').orderBy('createdAt', 'desc').limit(PAGE_LIMIT).get(),
    adminDb.collection('wallet_transactions').orderBy('createdAt', 'desc').limit(PAGE_LIMIT).get(),
    adminDb.collection('subscriptions').orderBy('createdAt', 'desc').limit(PAGE_LIMIT).get(),
    adminDb.collection('wallets').limit(PAGE_LIMIT).get(),
    adminDb.collection('refunds').orderBy('createdAt', 'desc').limit(PAGE_LIMIT).get(),
  ]);
  const rows = (snap) => snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  const payments = rows(paymentsSnap);
  const ledger = rows(ledgerSnap);
  const subscriptions = rows(subsSnap);
  const wallets = rows(walletsSnap);
  const refunds = rows(refundsSnap);
  const ledgerByRef = new Map();
  for (const tx of ledger) {
    const key = String(tx.referenceId || '');
    if (!ledgerByRef.has(key)) ledgerByRef.set(key, []);
    ledgerByRef.get(key).push(tx);
  }
  const txGroups = new Map();
  for (const payment of payments) {
    const key = String(payment.transactionId || '').trim().toLowerCase();
    if (!txGroups.has(key)) txGroups.set(key, []);
    txGroups.get(key).push(payment);
  }
  const issues = [];
  for (const payment of payments) {
    const related = ledgerByRef.get(String(payment.transactionId || '')) || [];
    if (payment.status === 'approved' && payment.purpose === 'wallet_recharge' && !related.some((tx) => tx.type === 'recharge')) {
      issues.push({ type: 'missing_wallet_credit', severity: 'high', paymentId: payment.id, transactionId: payment.transactionId, userId: payment.userId, amountBdt: money(payment.amountBdt), message: 'Approved recharge has no matching wallet credit ledger entry.' });
    }
    if (payment.status === 'approved' && payment.purpose === 'subscription' && !subscriptions.some((sub) => sub.paymentId === payment.id)) {
      issues.push({ type: 'missing_subscription', severity: 'high', paymentId: payment.id, transactionId: payment.transactionId, userId: payment.userId, amountBdt: money(payment.amountBdt), message: 'Approved subscription payment has no matching subscription record.' });
    }
    if (payment.status === 'pending' && Date.now() - toMillis(payment.createdAt) > 3 * 86400000) {
      issues.push({ type: 'stale_pending_payment', severity: 'medium', paymentId: payment.id, transactionId: payment.transactionId, userId: payment.userId, amountBdt: money(payment.amountBdt), message: 'Pending payment is older than 3 days.' });
    }
  }
  for (const [transactionId, group] of txGroups) {
    if (transactionId && group.length > 1) issues.push({ type: 'duplicate_transaction_id', severity: 'high', transactionId, paymentIds: group.map((p) => p.id), message: 'More than one payment record uses the same transaction ID.' });
  }
  const approved = payments.filter((p) => p.status === 'approved');
  const now = Date.now();
  const revenue = (days) => approved.filter((p) => now - toMillis(p.createdAt) <= days * 86400000).reduce((sum, p) => sum + money(p.amountBdt), 0);
  const dhakaToday = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const dhakaDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit' });
  const revenueToday = approved.filter((p) => { const created = toMillis(p.createdAt); return created > 0 && dhakaDate.format(new Date(created)) === dhakaToday; }).reduce((sum, p) => sum + money(p.amountBdt), 0);
  const monthly = {};
  for (const p of approved) {
    const date = new Date(toMillis(p.createdAt));
    if (!Number.isFinite(date.getTime())) continue;
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    monthly[key] = (monthly[key] || 0) + money(p.amountBdt);
  }
  return {
    payments, ledger, subscriptions, wallets, refunds, issues,
    summary: {
      approvedPaymentCount: approved.length,
      pendingPaymentCount: payments.filter((p) => p.status === 'pending').length,
      rejectedPaymentCount: payments.filter((p) => p.status === 'rejected').length,
      grossApprovedBdt: approved.reduce((sum, p) => sum + money(p.amountBdt), 0),
      revenueTodayBdt: revenueToday, revenue7DaysBdt: revenue(7), revenue30DaysBdt: revenue(30),
      walletLiabilityCredits: wallets.reduce((sum, w) => sum + money(w.balance), 0),
      activeSubscriptions: subscriptions.filter((s) => s.status === 'active' && toMillis(s.expiresAt) > now).length,
      expiredSubscriptions: subscriptions.filter((s) => s.status === 'expired' || (s.status === 'active' && toMillis(s.expiresAt) <= now)).length,
      newSubscriptions30Days: subscriptions.filter((s) => now - toMillis(s.createdAt) <= 30 * 86400000).length,
      packagePerformance: subscriptions.reduce((acc, s) => {
        const code = String(s.planCode || 'UNKNOWN');
        if (!acc[code]) acc[code] = { count: 0, activeCount: 0, revenueBdt: 0 };
        acc[code].count += 1;
        if (s.status === 'active' && toMillis(s.expiresAt) > now) acc[code].activeCount += 1;
        const pay = payments.find((p) => p.id === s.paymentId && p.status === 'approved');
        if (pay) acc[code].revenueBdt += money(pay.amountBdt);
        return acc;
      }, {}),
      monthlyRevenue: monthly,
      sampleLimited: payments.length === PAGE_LIMIT || ledger.length === PAGE_LIMIT || subscriptions.length === PAGE_LIMIT || wallets.length === PAGE_LIMIT,
    },
  };
}

async function reviewPayment(auth, body) {
  const paymentId = String(body.paymentId || '');
  const decision = body.decision;
  const note = String(body.note || '').slice(0, 300);
  if (!safeId(paymentId) || !['approved', 'rejected'].includes(decision)) throw new Error('INVALID_PAYMENT_REVIEW');
  const paymentRef = adminDb.collection('payments').doc(paymentId);
  const result = await adminDb.runTransaction(async (tx) => {
    const paymentSnap = await tx.get(paymentRef);
    if (!paymentSnap.exists) throw new Error('PAYMENT_NOT_FOUND');
    const payment = paymentSnap.data();
    if (payment.status !== 'pending') throw new Error('PAYMENT_ALREADY_REVIEWED');
    const now = FieldValue.serverTimestamp();
    const updates = { status: decision, reviewedBy: auth.email, reviewNote: note, updatedAt: now, reviewedByUid: auth.uid };
    if (decision === 'approved') {
      if (payment.purpose === 'wallet_recharge') {
        const credit = money(payment.creditsAmount || payment.amountBdt);
        if (!(credit > 0 && credit <= 1000000)) throw new Error('INVALID_CREDIT_AMOUNT');
        const walletRef = adminDb.collection('wallets').doc(payment.userId);
        const ledgerRef = adminDb.collection('wallet_transactions').doc(`pay_${paymentId}`);
        const [walletSnap, ledgerSnap] = await Promise.all([tx.get(walletRef), tx.get(ledgerRef)]);
        if (ledgerSnap.exists) throw new Error('PAYMENT_LEDGER_ALREADY_EXISTS');
        const wallet = walletSnap.exists ? walletSnap.data() : { balance: 0, totalRecharged: 0, totalSpent: 0 };
        const before = money(wallet.balance);
        const after = before + credit;
        tx.set(walletRef, { userId: payment.userId, balance: after, totalRecharged: money(wallet.totalRecharged) + credit, totalSpent: money(wallet.totalSpent), updatedAt: now });
        tx.create(ledgerRef, { userId: payment.userId, type: 'recharge', amount: credit, balanceBefore: before, balanceAfter: after, referenceId: payment.transactionId, paymentId, description: `Verified ${payment.method || 'manual'} wallet recharge`, createdAt: now, createdBy: auth.uid });
      } else if (payment.purpose === 'subscription') {
        const planRef = adminDb.collection('subscription_plans').doc(String(payment.packageId || ''));
        const planSnap = await tx.get(planRef);
        if (!planSnap.exists || planSnap.get('isActive') !== true) throw new Error('SUBSCRIPTION_PLAN_NOT_AVAILABLE');
        const plan = planSnap.data();
        const subscriptionRef = adminDb.collection('subscriptions').doc(`pay_${paymentId}`);
        const existingSub = await tx.get(subscriptionRef);
        if (existingSub.exists) throw new Error('SUBSCRIPTION_ALREADY_CREATED');
        const startsAt = new Date();
        const expiresAt = new Date(startsAt.getTime() + Math.max(1, money(plan.durationDays)) * 86400000);
        tx.create(subscriptionRef, {
          userId: payment.userId, planCode: plan.code, planName: plan.nameBn || plan.name || plan.code,
          status: 'active', unlocksTotal: money(plan.unlockLimit), unlocksUsed: 0,
          startsAt, expiresAt, paymentId, createdAt: now, updatedAt: now,
        });
      } else throw new Error('UNSUPPORTED_PAYMENT_PURPOSE');
    }
    tx.update(paymentRef, updates);
    return { purpose: payment.purpose, userId: payment.userId, amountBdt: money(payment.amountBdt), creditsAmount: money(payment.creditsAmount) };
  });
  await audit(auth, `payment_${decision}`, 'payments', paymentId, `Payment ${paymentId} ${decision}; purpose=${result.purpose}; amount=${result.amountBdt} BDT`);
  await notifyUser(result.userId || '', decision === 'approved' ? 'payment_approved' : 'payment_rejected', decision === 'approved' ? 'পেমেন্ট অনুমোদিত হয়েছে' : 'পেমেন্ট বাতিল হয়েছে', decision === 'approved' ? `আপনার ৳${result.amountBdt} পেমেন্ট অনুমোদিত হয়েছে।` : `আপনার পেমেন্টটি বাতিল হয়েছে। নোট: ${note || 'লেনদেন মেলেনি'}`);
  return result;
}

async function adjustWallet(auth, body) {
  const userId = String(body.userId || '');
  const amount = money(body.amount);
  const direction = body.direction;
  const reason = String(body.reason || '').trim().slice(0, 300);
  const requestKey = String(body.idempotencyKey || '');
  if (!safeId(userId) || !Number.isSafeInteger(amount) || amount <= 0 || amount > 1000000 || !['credit', 'debit'].includes(direction) || reason.length < 4 || !safeId(requestKey)) throw new Error('INVALID_WALLET_ADJUSTMENT');
  const walletRef = adminDb.collection('wallets').doc(userId);
  const operationRef = adminDb.collection('finance_operations').doc(requestKey);
  const ledgerRef = adminDb.collection('wallet_transactions').doc(`adm_${requestKey}`);
  await adminDb.runTransaction(async (tx) => {
    const [opSnap, walletSnap] = await Promise.all([tx.get(operationRef), tx.get(walletRef)]);
    if (opSnap.exists) return;
    const wallet = walletSnap.exists ? walletSnap.data() : { balance: 0, totalRecharged: 0, totalSpent: 0 };
    const before = money(wallet.balance);
    if (direction === 'debit' && before < amount) throw new Error('INSUFFICIENT_WALLET_BALANCE');
    const after = direction === 'credit' ? before + amount : before - amount;
    const now = FieldValue.serverTimestamp();
    tx.set(walletRef, { userId, balance: after, totalRecharged: money(wallet.totalRecharged) + (direction === 'credit' ? amount : 0), totalSpent: money(wallet.totalSpent) + (direction === 'debit' ? amount : 0), updatedAt: now });
    tx.create(ledgerRef, { userId, type: direction === 'credit' ? 'admin_credit' : 'admin_debit', amount, balanceBefore: before, balanceAfter: after, referenceId: requestKey, description: reason, createdAt: now, createdBy: auth.uid });
    tx.create(operationRef, { kind: 'wallet_adjustment', userId, amount, direction, reason, actorUid: auth.uid, createdAt: now });
  });
  await audit(auth, 'wallet_manual_adjustment', 'wallets', userId, `${direction} ${amount} credits; ${reason}`);
  await notifyUser(userId, 'wallet_admin_adjustment', 'ওয়ালেট সমন্বয়', `${direction === 'credit' ? '+' : '-'}${amount} ক্রেডিট: ${reason}`);
  return { ok: true };
}

async function requestRefund(auth, body) {
  const paymentId = String(body.paymentId || '');
  const reason = String(body.reason || '').trim().slice(0, 300);
  if (!safeId(paymentId) || reason.length < 4) throw new Error('INVALID_REFUND_REQUEST');
  const paymentRef = adminDb.collection('payments').doc(paymentId);
  const refundRef = adminDb.collection('refunds').doc(paymentId);
  await adminDb.runTransaction(async (tx) => {
    const [paymentSnap, refundSnap] = await Promise.all([tx.get(paymentRef), tx.get(refundRef)]);
    if (!paymentSnap.exists) throw new Error('PAYMENT_NOT_FOUND');
    if (refundSnap.exists) throw new Error('REFUND_ALREADY_EXISTS');
    const payment = paymentSnap.data();
    if (payment.status !== 'approved') throw new Error('ONLY_APPROVED_PAYMENTS_CAN_BE_REFUNDED');
    const now = FieldValue.serverTimestamp();
    if (payment.purpose === 'wallet_recharge') {
      const walletRef = adminDb.collection('wallets').doc(payment.userId);
      const ledgerRef = adminDb.collection('wallet_transactions').doc(`refund_${paymentId}`);
      const [walletSnap, ledgerSnap] = await Promise.all([tx.get(walletRef), tx.get(ledgerRef)]);
      if (!walletSnap.exists) throw new Error('WALLET_NOT_FOUND');
      if (ledgerSnap.exists) throw new Error('REFUND_LEDGER_ALREADY_EXISTS');
      const wallet = walletSnap.data();
      const debit = money(payment.creditsAmount || payment.amountBdt);
      const before = money(wallet.balance);
      if (before < debit) throw new Error('INSUFFICIENT_WALLET_BALANCE_FOR_REFUND');
      const after = before - debit;
      tx.update(walletRef, { balance: after, totalSpent: money(wallet.totalSpent) + debit, updatedAt: now });
      tx.create(ledgerRef, { userId: payment.userId, type: 'refund_debit', amount: debit, balanceBefore: before, balanceAfter: after, referenceId: payment.transactionId, paymentId, description: `Wallet credits reversed for refund: ${reason}`, createdAt: now, createdBy: auth.uid });
    } else if (payment.purpose === 'subscription') {
      const subQuery = await adminDb.collection('subscriptions').where('paymentId', '==', paymentId).limit(1).get();
      if (!subQuery.empty) {
        const subRef = subQuery.docs[0].ref;
        const subSnap = await tx.get(subRef);
        if (subSnap.exists) tx.update(subRef, { status: 'cancelled', cancelledAt: now, updatedAt: now, cancellationReason: reason });
      }
    }
    tx.create(refundRef, { paymentId, userId: payment.userId, amountBdt: money(payment.amountBdt), creditsReversed: payment.purpose === 'wallet_recharge' ? money(payment.creditsAmount || payment.amountBdt) : 0, purpose: payment.purpose, reason, status: 'pending_external_refund', externalRefundReference: '', requestedBy: auth.uid, createdAt: now, updatedAt: now });
    tx.update(paymentRef, { refundStatus: 'pending_external_refund', updatedAt: now });
  });
  const paymentAfter = await paymentRef.get();
  await audit(auth, 'refund_requested', 'refunds', paymentId, `Refund requested for payment ${paymentId}: ${reason}`);
  await notifyUser(paymentAfter.get('userId'), 'refund_requested', 'রিফান্ড প্রক্রিয়া শুরু হয়েছে', 'আপনার রিফান্ড অনুরোধ গ্রহণ করা হয়েছে। বাহ্যিক টাকা ফেরতের প্রক্রিয়া সম্পন্ন হলে জানানো হবে।');
  return { ok: true, status: 'pending_external_refund' };
}

async function completeRefund(auth, body) {
  const paymentId = String(body.paymentId || '');
  const reference = String(body.externalRefundReference || '').trim().slice(0, 120);
  if (!safeId(paymentId) || reference.length < 3) throw new Error('EXTERNAL_REFUND_REFERENCE_REQUIRED');
  const refundRef = adminDb.collection('refunds').doc(paymentId);
  const paymentRef = adminDb.collection('payments').doc(paymentId);
  await adminDb.runTransaction(async (tx) => {
    const [refundSnap, paymentSnap] = await Promise.all([tx.get(refundRef), tx.get(paymentRef)]);
    if (!refundSnap.exists || !paymentSnap.exists) throw new Error('REFUND_NOT_FOUND');
    if (refundSnap.get('status') !== 'pending_external_refund') throw new Error('REFUND_NOT_PENDING','INVALID_REFUND_REJECTION','REFUND_NOT_REJECTABLE');
    const now = FieldValue.serverTimestamp();
    tx.update(refundRef, { status: 'completed', externalRefundReference: reference, completedBy: auth.uid, completedAt: now, updatedAt: now });
    tx.update(paymentRef, { refundStatus: 'completed', updatedAt: now });
  });
  const paymentAfter = await paymentRef.get();
  await audit(auth, 'refund_completed', 'refunds', paymentId, `External refund completed with reference ${reference}`);
  await notifyUser(paymentAfter.get('userId'), 'refund_completed', 'রিফান্ড সম্পন্ন হয়েছে', `আপনার রিফান্ড সম্পন্ন হয়েছে। রেফারেন্স: ${reference}`);
  return { ok: true, status: 'completed' };
}

async function rejectRefund(auth, body) {
  const paymentId = String(body.paymentId || '');
  const reason = String(body.reason || '').trim().slice(0, 300);
  if (!safeId(paymentId) || reason.length < 4) throw new Error('INVALID_REFUND_REJECTION');
  const refundRef = adminDb.collection('refunds').doc(paymentId);
  const paymentRef = adminDb.collection('payments').doc(paymentId);
  await adminDb.runTransaction(async (tx) => {
    const [refundSnap, paymentSnap] = await Promise.all([tx.get(refundRef), tx.get(paymentRef)]);
    if (!refundSnap.exists || !paymentSnap.exists) throw new Error('REFUND_NOT_FOUND');
    const st = refundSnap.get('status');
    if (st !== 'requested' && st !== 'pending_external_refund') throw new Error('REFUND_NOT_REJECTABLE');
    const now = FieldValue.serverTimestamp();
    tx.update(refundRef, { status: 'rejected', rejectionReason: reason, rejectedBy: auth.uid, updatedAt: now });
    tx.update(paymentRef, { refundStatus: 'rejected', updatedAt: now });
  });
  const paymentAfter = await paymentRef.get();
  await audit(auth, 'refund_rejected', 'refunds', paymentId, `Refund rejected: ${reason}`);
  await notifyUser(paymentAfter.get('userId'), 'refund_rejected', 'রিফান্ড অনুরোধ বাতিল হয়েছে', `রিফান্ড অনুরোধ বাতিল করা হয়েছে। কারণ: ${reason}`);
  return { ok: true, status: 'rejected' };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') { res.setHeader('Allow', 'GET, POST, OPTIONS'); return res.status(204).end(); }
  if (!['GET', 'POST'].includes(req.method)) { res.setHeader('Allow', 'GET, POST, OPTIONS'); return send(res, 405, { error: 'METHOD_NOT_ALLOWED' }); }
  try {
    const auth = await requireStaff(req, FINANCE_ROLES);
    if (auth.error) return send(res, auth.status, { error: auth.error });
    if (!(await hasStaffPermission(auth, 'finance'))) return send(res, 403, { error: 'PERMISSION_DENIED' });
    if (req.method === 'GET') return send(res, 200, await getFinanceSnapshot());
    const body = req.body || {};
    let result;
    switch (body.action) {
      case 'review_payment': result = await reviewPayment(auth, body); break;
      case 'adjust_wallet': result = await adjustWallet(auth, body); break;
      case 'request_refund': result = await requestRefund(auth, body); break;
      case 'complete_refund':
        if (!['super_admin', 'admin'].includes(auth.role)) return send(res, 403, { error: 'ADMIN_ONLY' });
        result = await completeRefund(auth, body); break;
      case 'reject_refund':
        if (!['super_admin', 'admin'].includes(auth.role)) return send(res, 403, { error: 'ADMIN_ONLY' });
        result = await rejectRefund(auth, body); break;
      default: return send(res, 400, { error: 'INVALID_ACTION' });
    }
    return send(res, 200, result);
  } catch (error) {
    const known = new Set(['INVALID_PAYMENT_REVIEW','PAYMENT_NOT_FOUND','PAYMENT_ALREADY_REVIEWED','INVALID_CREDIT_AMOUNT','PAYMENT_LEDGER_ALREADY_EXISTS','SUBSCRIPTION_PLAN_NOT_AVAILABLE','SUBSCRIPTION_ALREADY_CREATED','UNSUPPORTED_PAYMENT_PURPOSE','INVALID_WALLET_ADJUSTMENT','INSUFFICIENT_WALLET_BALANCE','INVALID_REFUND_REQUEST','REFUND_ALREADY_EXISTS','ONLY_APPROVED_PAYMENTS_CAN_BE_REFUNDED','WALLET_NOT_FOUND','REFUND_LEDGER_ALREADY_EXISTS','INSUFFICIENT_WALLET_BALANCE_FOR_REFUND','EXTERNAL_REFUND_REFERENCE_REQUIRED','REFUND_NOT_FOUND','REFUND_NOT_PENDING']);
    if (known.has(error?.message)) return send(res, 400, { error: error.message });
    console.error('Finance API error:', error);
    return send(res, 500, { error: 'FINANCE_OPERATION_FAILED' });
  }
}
