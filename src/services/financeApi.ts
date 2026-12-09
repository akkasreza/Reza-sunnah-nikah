import { auth } from '../lib/firebase';

export interface FinanceSnapshot {
  payments: any[];
  ledger: any[];
  subscriptions: any[];
  wallets: any[];
  refunds: any[];
  issues: any[];
  summary: {
    approvedPaymentCount: number; pendingPaymentCount: number; rejectedPaymentCount: number;
    grossApprovedBdt: number; revenueTodayBdt: number; revenue7DaysBdt: number; revenue30DaysBdt: number;
    walletLiabilityCredits: number; activeSubscriptions: number; expiredSubscriptions: number;
    newSubscriptions30Days?: number;
    packagePerformance?: Record<string, { count: number; activeCount: number; revenueBdt: number }>;
    monthlyRevenue: Record<string, number>; sampleLimited: boolean;
  };
}

async function callFinance<T>(method: 'GET' | 'POST', body?: Record<string, unknown>): Promise<T> {
  const user = auth.currentUser;
  if (!user) throw new Error('লগইন প্রয়োজন।');
  const token = await user.getIdToken();
  const response = await fetch('/api/admin/finance', {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const messages: Record<string, string> = {
      PAYMENT_ALREADY_REVIEWED: 'এই পেমেন্ট ইতিমধ্যে যাচাই করা হয়েছে।',
      INSUFFICIENT_WALLET_BALANCE: 'ওয়ালেটে পর্যাপ্ত ক্রেডিট নেই।',
      INSUFFICIENT_WALLET_BALANCE_FOR_REFUND: 'রিফান্ডের জন্য প্রয়োজনীয় ক্রেডিট ওয়ালেটে নেই।',
      REFUND_ALREADY_EXISTS: 'এই পেমেন্টের রিফান্ড ইতিমধ্যে তৈরি হয়েছে।',
      ONLY_APPROVED_PAYMENTS_CAN_BE_REFUNDED: 'শুধু অনুমোদিত পেমেন্ট রিফান্ড করা যাবে।',
      SUBSCRIPTION_PLAN_NOT_AVAILABLE: 'সাবস্ক্রিপশন প্ল্যান পাওয়া যায়নি বা নিষ্ক্রিয়।',
    };
    throw new Error(messages[result.error] || result.error || 'ফাইন্যান্স সার্ভার অনুরোধ ব্যর্থ হয়েছে।');
  }
  return result as T;
}

export const fetchFinanceSnapshot = () => callFinance<FinanceSnapshot>('GET');
export const financeReviewPayment = (paymentId: string, decision: 'approved' | 'rejected', note: string) =>
  callFinance<{ ok?: boolean }>('POST', { action: 'review_payment', paymentId, decision, note });
export const financeAdjustWallet = (userId: string, amount: number, direction: 'credit' | 'debit', reason: string) =>
  callFinance<{ ok: boolean }>('POST', { action: 'adjust_wallet', userId, amount, direction, reason, idempotencyKey: crypto.randomUUID().replace(/-/g, '') });
export const financeRequestRefund = (paymentId: string, reason: string) =>
  callFinance<{ ok: boolean; status: string }>('POST', { action: 'request_refund', paymentId, reason });
export const financeCompleteRefund = (paymentId: string, externalRefundReference: string) =>
  callFinance<{ ok: boolean; status: string }>('POST', { action: 'complete_refund', paymentId, externalRefundReference });
export const financeRejectRefund = (paymentId: string, reason: string) =>
  callFinance<{ ok: boolean; status: string }>('POST', { action: 'reject_refund', paymentId, reason });
