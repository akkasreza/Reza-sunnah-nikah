import { adminDb, FieldValue, requireStaff, hasStaffPermission } from '../_lib/firebase-admin.js';

const COLLECTIONS = new Set([
  'verification_cases',
  'marriage_proposals',
  'guardian_records',
  'profile_correction_requests',
  'featured_profiles',
  'users',
  'duplicate_profiles',
  'suspension_history',
]);
const READ_ROLES = ['super_admin', 'admin', 'moderator'];
const WRITE_ROLES = ['super_admin', 'admin', 'moderator'];
const MAX_PAGE_SIZE = 100;

function isSafeId(value) { return typeof value === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value); }

function send(res, status, body) {
  res.status(status).json(body);
}

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Allow', 'GET, POST, PATCH, OPTIONS');
    return res.status(204).end();
  }
  if (!['GET', 'POST', 'PATCH'].includes(req.method)) {
    res.setHeader('Allow', 'GET, POST, PATCH, OPTIONS');
    return send(res, 405, { error: 'METHOD_NOT_ALLOWED' });
  }

  try {
    const auth = await requireStaff(req, req.method === 'GET' ? READ_ROLES : WRITE_ROLES);
    if (auth.error) return send(res, auth.status, { error: auth.error });
    if (!(await hasStaffPermission(auth, 'profiles'))) return send(res, 403, { error: 'PERMISSION_DENIED' });

    if (req.method === 'GET') {
      const collectionName = String(req.query.collection || '');
      if (!COLLECTIONS.has(collectionName)) return send(res, 400, { error: 'INVALID_COLLECTION' });
      const pageSize = Math.min(Math.max(Number(req.query.limit) || 30, 1), MAX_PAGE_SIZE);
      if (['users', 'guardian_records', 'suspension_history'].includes(collectionName) && !['super_admin', 'admin'].includes(auth.role)) return send(res, 403, { error: 'FORBIDDEN' });
      if (collectionName === 'duplicate_profiles') {
        const snap = await adminDb.collection('profiles').orderBy('updatedAt', 'desc').limit(200).get();
        const byUser = new Map();
        const bySig = new Map();
        for (const doc of snap.docs) {
          const d = doc.data() || {};
          const row = { id: doc.id, profileCode: d.profileCode || doc.id, userId: d.userId || '', displayName: d.displayName || '', district: d.district || '', dateOfBirth: d.dateOfBirth || '', status: d.status || '' };
          if (row.userId) { byUser.set(row.userId, [...(byUser.get(row.userId) || []), row]); }
          const sig = `${String(row.displayName).trim().toLowerCase()}|${String(row.district).trim().toLowerCase()}|${String(row.dateOfBirth).trim()}`;
          if (row.displayName && row.dateOfBirth) { bySig.set(sig, [...(bySig.get(sig) || []), row]); }
        }
        const dups = [];
        for (const [uid, list] of byUser.entries()) if (list.length > 1) dups.push({ id: `dup_user_${uid}`, matchType: 'same_user_multiple_profiles', userId: uid, count: list.length, profiles: list });
        for (const [sig, list] of bySig.entries()) if (list.length > 1) dups.push({ id: `dup_sig_${Buffer.from(sig).toString('base64url').slice(0, 40)}`, matchType: 'same_name_district_dob', signature: sig, count: list.length, profiles: list });
        return send(res, 200, { items: dups });
      }
      const orderCol = collectionName === 'suspension_history' ? 'createdAt' : 'updatedAt';
      const snapshot = await adminDb.collection(collectionName)
        .orderBy(orderCol, 'desc').limit(pageSize).get();
      let items = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      if (collectionName === 'guardian_records') {
        const profileSnapshot = await adminDb.collection('profiles').orderBy('updatedAt', 'desc').limit(pageSize).get();
        const privateRows = await Promise.all(profileSnapshot.docs.map(async profileDoc => {
          const privateSnap = await adminDb.collection('profiles').doc(profileDoc.id).collection('private').doc('details').get();
          if (!privateSnap.exists) return null;
          const privateData = privateSnap.data() || {};
          if (!privateData.guardianName && !privateData.guardianPhone) return null;
          return { id: `profile__${profileDoc.id}`, source: 'private_profile', profileId: profileDoc.id, profileCode: profileDoc.get('profileCode'), displayName: profileDoc.get('displayName'), userId: profileDoc.get('userId'), guardianName: privateData.guardianName || '', guardianPhone: privateData.guardianPhone || '', guardianRelation: privateData.guardianRelation || '', guardianConsent: Boolean(privateData.guardianConsent), verificationStatus: privateData.guardianVerificationStatus || 'pending', status: 'existing', updatedAt: privateData.updatedAt || profileDoc.get('updatedAt') };
        }));
        items = [...privateRows.filter(Boolean), ...items].slice(0, MAX_PAGE_SIZE);
      }
      return send(res, 200, { items });
    }

    const body = req.body || {};
    const collectionName = String(body.collection || '');
    if (!COLLECTIONS.has(collectionName)) return send(res, 400, { error: 'INVALID_COLLECTION' });

    if (collectionName === 'users' && !['super_admin', 'admin'].includes(auth.role)) return send(res, 403, { error: 'FORBIDDEN' });
    if (collectionName === 'guardian_records' && !['super_admin', 'admin'].includes(auth.role)) return send(res, 403, { error: 'FORBIDDEN' });

    if (req.method === 'POST') {
      if (collectionName === 'users') return send(res, 405, { error: 'USER_CREATE_NOT_ALLOWED' });
      const data = body.data;
      if (!data || typeof data !== 'object' || Array.isArray(data)) return send(res, 400, { error: 'INVALID_DATA' });
      const schema = {
        verification_cases: ['profileId', 'userId', 'status', 'notes', 'documentRefs', 'priority'],
        marriage_proposals: ['userId', 'targetProfileId', 'status', 'message', 'proposalId'],
        guardian_records: ['userId', 'guardianName', 'guardianPhone', 'guardianRelation', 'guardianConsent', 'verificationStatus', 'status', 'notes'],
        profile_correction_requests: ['profileId', 'userId', 'requestedChanges', 'originalValues', 'correctedValues', 'status', 'notes'],
        featured_profiles: ['profileId', 'status', 'isActive', 'startsAt', 'endsAt', 'priority'],
      };
      const allowedKeys = new Set(schema[collectionName] || []);
      const clean = Object.fromEntries(Object.entries(data).filter(([key]) => allowedKeys.has(key)));
      if (Object.keys(clean).length === 0) return send(res, 400, { error: 'EMPTY_DATA' });
      const requiredByCollection = { verification_cases: ['profileId', 'userId'], marriage_proposals: ['userId', 'targetProfileId'], guardian_records: ['userId', 'guardianName', 'guardianPhone'], profile_correction_requests: ['profileId', 'requestedChanges'], featured_profiles: ['profileId', 'endsAt'] };
      if ((requiredByCollection[collectionName] || []).some(key => !clean[key])) return send(res, 400, { error: 'MISSING_REQUIRED_FIELDS' });
      if (clean.status && !['pending', 'in_review', 'approved', 'rejected', 'accepted', 'declined', 'withdrawn', 'active', 'inactive', 'resolved'].includes(clean.status)) return send(res, 400, { error: 'INVALID_STATUS' });
      for (const key of ['profileId', 'userId', 'targetProfileId', 'guardianName', 'guardianPhone', 'guardianRelation', 'notes', 'message', 'requestedChanges']) {
        if (clean[key] !== undefined && (typeof clean[key] !== 'string' || clean[key].length > 2000)) return send(res, 400, { error: 'INVALID_FIELD_' + key.toUpperCase() });
      }
      if (clean.profileId && !isSafeId(clean.profileId) || clean.targetProfileId && !isSafeId(clean.targetProfileId) || clean.userId && !isSafeId(clean.userId)) return send(res, 400, { error: 'INVALID_REFERENCE_ID' });
      if (clean.profileId || clean.targetProfileId) {
        const profileId = clean.profileId || clean.targetProfileId;
        const profileSnap = await adminDb.collection('profiles').doc(profileId).get();
        if (!profileSnap.exists) return send(res, 404, { error: 'PROFILE_NOT_FOUND' });
        if (['verification_cases', 'profile_correction_requests'].includes(collectionName)) {
          const ownerUid = profileSnap.get('userId');
          if (clean.userId && clean.userId !== ownerUid) return send(res, 400, { error: 'PROFILE_USER_MISMATCH' });
          if (!clean.userId) clean.userId = ownerUid;
        }
        if (collectionName === 'featured_profiles' && profileSnap.get('status') !== 'approved') return send(res, 400, { error: 'FEATURED_PROFILE_MUST_BE_APPROVED' });
        if (collectionName === 'marriage_proposals' && profileSnap.get('status') !== 'approved') return send(res, 400, { error: 'PROPOSAL_TARGET_NOT_AVAILABLE' });
      }
      if (clean.userId) {
        const userSnap = await adminDb.collection('users').doc(clean.userId).get();
        if (!userSnap.exists) return send(res, 404, { error: 'USER_NOT_FOUND' });
      }
      if (collectionName === 'featured_profiles' && clean.endsAt && !Number.isFinite(new Date(clean.endsAt).getTime())) return send(res, 400, { error: 'INVALID_FEATURED_END_DATE' });
      const ref = await adminDb.collection(collectionName).add({
        ...clean,
        createdBy: auth.uid,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
      await adminDb.collection('admin_audit_logs').add({
        actorUid: auth.uid, actorEmail: auth.email, actorRole: auth.role,
        action: 'intelligence_create', targetCollection: collectionName, targetId: ref.id,
        summary: `Created ${collectionName} record ${ref.id}`.slice(0, 500),
        createdAt: FieldValue.serverTimestamp(),
      });
      return send(res, 201, { id: ref.id });
    }

    const id = String(body.id || '');
    const patch = body.data;
    if (!id || id.length > 140 || !patch || typeof patch !== 'object' || Array.isArray(patch)) return send(res, 400, { error: 'INVALID_UPDATE' });
    if (collectionName === 'guardian_records' && id.startsWith('profile__')) {
      if (!isSafeId(id.slice('profile__'.length))) return send(res, 400, { error: 'INVALID_PROFILE_ID' });
    } else if (!isSafeId(id)) return send(res, 400, { error: 'INVALID_RECORD_ID' });
    if (collectionName === 'profile_correction_requests' && patch?.status === 'resolved' && typeof patch.correctedValues === 'string') {
      let corrected;
      try { corrected = JSON.parse(patch.correctedValues); } catch { return send(res, 400, { error: 'CORRECTED_VALUES_MUST_BE_JSON' }); }
      if (!corrected || typeof corrected !== 'object' || Array.isArray(corrected)) return send(res, 400, { error: 'INVALID_CORRECTED_VALUES' });
      const profileFields = new Set(['displayName', 'district', 'upazila', 'profession', 'shortIntro', 'age', 'height', 'division', 'permanentDistrict', 'maritalStatus']);
      const cleanProfile = Object.fromEntries(Object.entries(corrected).filter(([key]) => profileFields.has(key)));
      if (!Object.keys(cleanProfile).length || Object.keys(cleanProfile).length !== Object.keys(corrected).length) return send(res, 400, { error: 'INVALID_CORRECTION_FIELDS' });
      for (const [key, value] of Object.entries(cleanProfile)) {
        if (key === 'age') { if (typeof value !== 'number' || value < 18 || value > 90) return send(res, 400, { error: 'INVALID_CORRECTED_AGE' }); }
        else if (key === 'maritalStatus') { if (!['unmarried', 'divorced_female', 'divorced_male', 'widow', 'widower', 'second_marriage', 'polygamy_interested'].includes(value)) return send(res, 400, { error: 'INVALID_MARITAL_STATUS' }); }
        else if (typeof value !== 'string' || value.length > (key === 'shortIntro' ? 500 : 120) || (['displayName', 'district', 'profession', 'height', 'division', 'permanentDistrict'].includes(key) && value.trim().length < 2) || (key === 'shortIntro' && value.trim().length < 10)) return send(res, 400, { error: 'INVALID_CORRECTED_FIELD_' + key.toUpperCase() });
      }
      const requestRef = adminDb.collection('profile_correction_requests').doc(id);
      let profileId = '';
      await adminDb.runTransaction(async tx => {
        const requestSnap = await tx.get(requestRef);
        if (!requestSnap.exists) throw new Error('NOT_FOUND');
        profileId = String(requestSnap.get('profileId') || '');
        if (!profileId) throw new Error('PROFILE_NOT_FOUND');
        const profileRef = adminDb.collection('profiles').doc(profileId);
        const profileSnap = await tx.get(profileRef);
        if (!profileSnap.exists) throw new Error('PROFILE_NOT_FOUND');
        tx.update(profileRef, { ...cleanProfile, updatedAt: FieldValue.serverTimestamp() });
        tx.update(requestRef, { correctedValues: JSON.stringify(cleanProfile), status: 'resolved', updatedAt: FieldValue.serverTimestamp(), updatedBy: auth.uid });
      });
      await adminDb.collection('admin_audit_logs').add({
        actorUid: auth.uid, actorEmail: auth.email, actorRole: auth.role,
        action: 'profile_correction_applied', targetCollection: 'profiles', targetId: profileId,
        summary: `Applied approved profile correction fields: ${Object.keys(cleanProfile).join(', ')}`.slice(0, 500),
        createdAt: FieldValue.serverTimestamp(),
      });
      return send(res, 200, { ok: true, applied: true });
    }

    if (collectionName === 'guardian_records' && id.startsWith('profile__')) {
      if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return send(res, 400, { error: 'INVALID_UPDATE' });
      const cleanGuardian = Object.fromEntries(Object.entries(patch).filter(([key]) => ['guardianName', 'guardianPhone', 'guardianRelation', 'guardianConsent', 'guardianVerificationStatus'].includes(key)));
      if (!Object.keys(cleanGuardian).length || Object.entries(cleanGuardian).some(([key, value]) => key === 'guardianConsent' ? typeof value !== 'boolean' : key === 'guardianVerificationStatus' ? !['pending', 'verified', 'rejected'].includes(value) : typeof value !== 'string' || value.length > (key === 'guardianPhone' ? 30 : 120))) return send(res, 400, { error: 'INVALID_GUARDIAN_UPDATE' });
      const profileId = id.slice('profile__'.length);
      const privateRef = adminDb.collection('profiles').doc(profileId).collection('private').doc('details');
      await adminDb.runTransaction(async tx => {
        const privateSnap = await tx.get(privateRef);
        if (!privateSnap.exists) throw new Error('NOT_FOUND');
        tx.update(privateRef, { ...cleanGuardian, updatedAt: FieldValue.serverTimestamp() });
      });
      await adminDb.collection('admin_audit_logs').add({
        actorUid: auth.uid, actorEmail: auth.email, actorRole: auth.role,
        action: 'guardian_details_update', targetCollection: 'profiles/private/details', targetId: profileId,
        summary: `Updated guardian contact fields: ${Object.keys(cleanGuardian).join(', ')}`.slice(0, 500),
        createdAt: FieldValue.serverTimestamp(),
      });
      return send(res, 200, { ok: true });
    }
    const updateSchemas = {
      verification_cases: new Set(['status', 'notes', 'documentRefs', 'priority']),
      marriage_proposals: new Set(['status', 'message']),
      guardian_records: new Set(['status', 'guardianName', 'guardianPhone', 'guardianRelation', 'guardianConsent', 'verificationStatus', 'notes']),
      profile_correction_requests: new Set(['status', 'requestedChanges', 'correctedValues', 'notes']),
      featured_profiles: new Set(['status', 'startsAt', 'endsAt', 'priority', 'isActive']),
    };
    const allowedKeys = collectionName === 'users'
      ? new Set(['isActive', 'suspensionReason'])
      : (updateSchemas[collectionName] || new Set());
    const clean = Object.fromEntries(Object.entries(patch).filter(([key]) => allowedKeys.has(key)));
    if (collectionName === 'users' && ((clean.isActive !== undefined && typeof clean.isActive !== 'boolean') || (clean.suspensionReason !== undefined && (typeof clean.suspensionReason !== 'string' || clean.suspensionReason.length > 500)))) return send(res, 400, { error: 'INVALID_USER_UPDATE' });
    if (collectionName === 'users' && id === auth.uid && clean.isActive === false) return send(res, 400, { error: 'CANNOT_SUSPEND_SELF' });
    if (clean.status && !['pending', 'in_review', 'approved', 'rejected', 'accepted', 'declined', 'withdrawn', 'active', 'inactive', 'resolved'].includes(clean.status)) return send(res, 400, { error: 'INVALID_STATUS' });
    for (const key of ['notes', 'message', 'requestedChanges', 'guardianName', 'guardianPhone', 'guardianRelation']) if (clean[key] !== undefined && (typeof clean[key] !== 'string' || clean[key].length > 2000)) return send(res, 400, { error: 'INVALID_FIELD_' + key.toUpperCase() });
    if (Object.keys(clean).length === 0) return send(res, 400, { error: 'EMPTY_UPDATE' });
    const ref = adminDb.collection(collectionName).doc(id);
    await adminDb.runTransaction(async tx => {
      const snap = await tx.get(ref);
      if (!snap.exists) throw new Error('NOT_FOUND');
      tx.update(ref, collectionName === 'users'
        ? { ...clean, updatedAt: FieldValue.serverTimestamp() }
        : { ...clean, updatedAt: FieldValue.serverTimestamp(), updatedBy: auth.uid });
    });
    if (collectionName === 'users' && typeof clean.isActive === 'boolean') {
      await adminDb.collection('suspension_history').add({
        userId: id, action: clean.isActive ? 'reactivated' : 'suspended',
        reason: String(clean.suspensionReason || '').trim(),
        actorUid: auth.uid, actorEmail: auth.email, createdAt: FieldValue.serverTimestamp(),
      });
    }
    await adminDb.collection('admin_audit_logs').add({
      actorUid: auth.uid, actorEmail: auth.email, actorRole: auth.role,
      action: 'intelligence_update', targetCollection: collectionName, targetId: id,
      summary: `Updated ${collectionName} record ${id}; fields: ${Object.keys(clean).join(', ')}`.slice(0, 500),
      createdAt: FieldValue.serverTimestamp(),
    });
    return send(res, 200, { ok: true });
  } catch (error) {
    if (error?.message === 'NOT_FOUND') return send(res, 404, { error: 'NOT_FOUND' });
    console.error('Admin intelligence API error:', error);
    return send(res, 500, { error: 'INTERNAL_ERROR' });
  }
}
