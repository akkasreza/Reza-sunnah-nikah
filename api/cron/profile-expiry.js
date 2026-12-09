import { adminDb, FieldValue } from '../_lib/firebase-admin.js';

const send = (res, s, b) => res.status(s).json(b);
const toMs = (v) => (v?.toMillis ? v.toMillis() : v ? new Date(v).getTime() : NaN);

export default async function handler(req, res) {
  const expected = process.env.CRON_SECRET;
  const auth = req.headers.authorization || '';
  if (!expected || auth !== `Bearer ${expected}`) return send(res, 401, { error: 'UNAUTHORIZED' });
  try {
    const now = Date.now();
    const snap = await adminDb.collection('profiles').where('status', '==', 'approved').orderBy('expiresAt', 'asc').limit(400).get();
    const expired = snap.docs.filter((d) => { const ms = toMs(d.get('expiresAt')); return Number.isFinite(ms) && ms <= now; });
    for (let i = 0; i < expired.length; i += 200) {
      const batch = adminDb.batch();
      expired.slice(i, i + 200).forEach((d) => {
        batch.update(d.ref, { status: 'hidden', expiryStatus: 'expired', updatedAt: FieldValue.serverTimestamp() });
        const uid = d.get('userId');
        if (uid) {
          batch.set(adminDb.collection('notifications').doc(), {
            userId: uid, type: 'profile_expired',
            title: 'বায়োডাটার মেয়াদ উত্তীর্ণ হয়েছে',
            message: `আপনার বায়োডাটা (${d.get('profileCode') || d.id})-এর মেয়াদ শেষ হওয়ায় এটি লুকানো হয়েছে। নবায়নের জন্য অ্যাডমিনের সাথে যোগাযোগ করুন।`,
            isRead: false, createdAt: FieldValue.serverTimestamp(),
          });
        }
      });
      await batch.commit();
    }
    const featuredSnap = await adminDb.collection('featured_profiles').where('isActive', '==', true).limit(200).get();
    const expiredFeatured = featuredSnap.docs.filter((d) => { const ms = toMs(d.get('endsAt')); return Number.isFinite(ms) && ms <= now; });
    for (let i = 0; i < expiredFeatured.length; i += 400) {
      const batch = adminDb.batch();
      expiredFeatured.slice(i, i + 400).forEach((d) => batch.update(d.ref, { isActive: false, status: 'inactive', updatedAt: FieldValue.serverTimestamp() }));
      await batch.commit();
    }
    await adminDb.collection('system_logs').add({ type: 'profile_expiry_cron', expired: expired.length, scanned: snap.size, featuredExpired: expiredFeatured.length, createdAt: FieldValue.serverTimestamp() });
    return send(res, 200, { ok: true, expired: expired.length, scanned: snap.size, featuredExpired: expiredFeatured.length });
  } catch (e) {
    console.error(e);
    return send(res, 500, { error: 'EXPIRY_JOB_FAILED' });
  }
}
