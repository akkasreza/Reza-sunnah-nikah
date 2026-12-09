import { adminDb, FieldValue, requireStaff, hasStaffPermission } from '../_lib/firebase-admin.js';

const send = (res, s, b) => res.status(s).json(b);
const ROLES = ['super_admin', 'admin', 'moderator', 'support_staff'];
const toMs = (v) => (v?.toMillis ? v.toMillis() : v ? new Date(v).getTime() : NaN);

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') { res.setHeader('Allow', 'POST,GET'); return res.status(204).end(); }
  if (!['POST', 'GET'].includes(req.method)) return send(res, 405, { error: 'METHOD_NOT_ALLOWED' });
  try {
    const auth = await requireStaff(req, ROLES);
    if (auth.error) return send(res, auth.status, { error: auth.error });
    if (req.method === 'GET') {
      if (!['super_admin', 'admin'].includes(auth.role) || !(await hasStaffPermission(auth, 'cms_read'))) return send(res, 403, { error: 'FORBIDDEN' });
      const snap = await adminDb.collection('website_settings').doc('maintenance').get();
      return send(res, 200, { maintenance: snap.exists ? snap.data() : { enabled: false, message: 'সাইট সাময়িক রক্ষণাবেক্ষণে রয়েছে।', scheduledStartAt: '', scheduledEndAt: '' } });
    }
    const { action } = req.body || {};
    if (action === 'maintenance') {
      if (!['super_admin', 'admin'].includes(auth.role) || !(await hasStaffPermission(auth, 'cms'))) return send(res, 403, { error: 'FORBIDDEN' });
      const enabled = req.body.enabled === true;
      const message = String(req.body.message || 'সাইট সাময়িক রক্ষণাবেক্ষণে রয়েছে।').slice(0, 500);
      const scheduledStartAt = String(req.body.scheduledStartAt || '').trim().slice(0, 64);
      const scheduledEndAt = String(req.body.scheduledEndAt || '').trim().slice(0, 64);
      if (scheduledStartAt && !Number.isFinite(new Date(scheduledStartAt).getTime())) return send(res, 400, { error: 'INVALID_SCHEDULED_START' });
      if (scheduledEndAt && !Number.isFinite(new Date(scheduledEndAt).getTime())) return send(res, 400, { error: 'INVALID_SCHEDULED_END' });
      await adminDb.collection('website_settings').doc('maintenance').set({ enabled, message, scheduledStartAt, scheduledEndAt, updatedBy: auth.uid, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
      await adminDb.collection('admin_audit_logs').add({ actorUid: auth.uid, actorEmail: auth.email, actorRole: auth.role, action: 'maintenance_mode', targetCollection: 'website_settings', targetId: 'maintenance', summary: `Maintenance mode ${enabled ? 'enabled' : 'disabled'}`, createdAt: FieldValue.serverTimestamp() });
      return send(res, 200, { ok: true, enabled });
    }
    if (action === 'set_profile_expiry' || action === 'renew_profile') {
      if (!['super_admin', 'admin', 'moderator'].includes(auth.role) || !(await hasStaffPermission(auth, 'profiles'))) return send(res, 403, { error: 'FORBIDDEN' });
      const profileId = String(req.body.profileId || '');
      const date = String(req.body.expiresAt || '');
      if (!/^[A-Za-z0-9_-]{1,128}$/.test(profileId) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return send(res, 400, { error: 'INVALID_EXPIRY' });
      const expires = new Date(`${date}T23:59:59.999+06:00`);
      if (!Number.isFinite(expires.getTime())) return send(res, 400, { error: 'INVALID_EXPIRY' });
      const ref = adminDb.collection('profiles').doc(profileId);
      const snap = await ref.get();
      if (!snap.exists) return send(res, 404, { error: 'PROFILE_NOT_FOUND' });
      const updates = action === 'renew_profile'
        ? { status: 'approved', expiresAt: expires, expiryStatus: 'active', updatedAt: FieldValue.serverTimestamp() }
        : { expiresAt: expires, expiryStatus: 'scheduled', updatedAt: FieldValue.serverTimestamp() };
      await ref.update(updates);
      const ownerUid = snap.get('userId');
      if (action === 'renew_profile' && ownerUid) {
        await adminDb.collection('notifications').add({
          userId: ownerUid, type: 'profile_renewed', title: 'বায়োডাটা নবায়ন সম্পন্ন হয়েছে',
          message: `আপনার বায়োডাটা (${snap.get('profileCode') || profileId}) ${date} পর্যন্ত নবায়ন করা হয়েছে।`,
          isRead: false, createdAt: FieldValue.serverTimestamp(),
        });
      }
      await adminDb.collection('admin_audit_logs').add({ actorUid: auth.uid, actorEmail: auth.email, actorRole: auth.role, action: action === 'renew_profile' ? 'profile_renewed' : 'profile_expiry_set', targetCollection: 'profiles', targetId: profileId, summary: `${action} until ${date}`, createdAt: FieldValue.serverTimestamp() });
      return send(res, 200, { ok: true });
    }
    if (action === 'expire_profiles') {
      if (!['super_admin', 'admin', 'moderator'].includes(auth.role) || !(await hasStaffPermission(auth, 'profiles'))) return send(res, 403, { error: 'FORBIDDEN' });
      const now = Date.now();
      const snap = await adminDb.collection('profiles').where('status', '==', 'approved').orderBy('expiresAt', 'asc').limit(400).get();
      const expired = snap.docs.filter((d) => { const ms = toMs(d.get('expiresAt')); return Number.isFinite(ms) && ms <= now; });
      let count = 0;
      for (let i = 0; i < expired.length; i += 200) {
        const batch = adminDb.batch();
        expired.slice(i, i + 200).forEach((d) => {
          batch.update(d.ref, { status: 'hidden', expiryStatus: 'expired', updatedAt: FieldValue.serverTimestamp() });
          const uid = d.get('userId');
          if (uid) {
            batch.set(adminDb.collection('notifications').doc(), {
              userId: uid, type: 'profile_expired', title: 'বায়োডাটার মেয়াদ উত্তীর্ণ হয়েছে',
              message: `আপনার বায়োডাটা (${d.get('profileCode') || d.id})-এর মেয়াদ শেষ হওয়ায় এটি লুকানো হয়েছে।`,
              isRead: false, createdAt: FieldValue.serverTimestamp(),
            });
          }
          count++;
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
      await adminDb.collection('admin_audit_logs').add({ actorUid: auth.uid, actorEmail: auth.email, actorRole: auth.role, action: 'profile_expiry_sweep', targetCollection: 'profiles', summary: `Expired ${count} profiles & ${expiredFeatured.length} featured`, createdAt: FieldValue.serverTimestamp() });
      return send(res, 200, { ok: true, expired: count, scanned: snap.size, featuredExpired: expiredFeatured.length });
    }
    return send(res, 400, { error: 'UNKNOWN_ACTION' });
  } catch (e) {
    console.error(e);
    return send(res, 500, { error: 'INTERNAL_SERVER_ERROR' });
  }
}
