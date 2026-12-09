import { adminAuth, adminDb, FieldValue, checkRateLimit } from './_lib/firebase-admin.js';

function send(res, status, body) { return res.status(status).json(body); }

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return res.status(204).end();
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return send(res, 405, { error: 'METHOD_NOT_ALLOWED' });
  }
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!token) return send(res, 401, { error: 'UNAUTHENTICATED' });
    const decoded = await adminAuth.verifyIdToken(token, true);
    if (!decoded.email_verified) return send(res, 403, { error: 'EMAIL_NOT_VERIFIED' });
    if (!checkRateLimit(`proposal_${decoded.uid}`, 10, 60000)) return send(res, 429, { error: 'RATE_LIMITED' });
    const userRef = adminDb.collection('users').doc(decoded.uid);
    const userSnap = await userRef.get();
    if (!userSnap.exists || userSnap.get('isActive') !== true) return send(res, 403, { error: 'ACCOUNT_NOT_ACTIVE' });

    const targetProfileId = String(req.body?.targetProfileId || '').trim();
    const message = String(req.body?.message || '').trim().slice(0, 1000);
    if (!targetProfileId) return send(res, 400, { error: 'TARGET_PROFILE_REQUIRED' });
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(targetProfileId)) return send(res, 400, { error: 'INVALID_TARGET_PROFILE' });
    const profileRef = adminDb.collection('profiles').doc(targetProfileId);
    const profileSnap = await profileRef.get();
    if (!profileSnap.exists || profileSnap.get('status') !== 'approved') return send(res, 404, { error: 'PROFILE_NOT_AVAILABLE' });
    if (profileSnap.get('userId') === decoded.uid) return send(res, 400, { error: 'CANNOT_PROPOSE_TO_OWN_PROFILE' });

    const recentProposals = await adminDb.collection('marriage_proposals')
      .where('userId', '==', decoded.uid).limit(100).get();
    const hasPending = recentProposals.docs.some(doc => doc.get('targetProfileId') === targetProfileId && doc.get('status') === 'pending');
    if (hasPending) return send(res, 409, { error: 'PENDING_PROPOSAL_EXISTS' });

    const proposalRef = await adminDb.collection('marriage_proposals').add({
      userId: decoded.uid,
      targetProfileId,
      targetProfileCode: profileSnap.get('profileCode') || '',
      status: 'pending',
      message,
      createdBy: decoded.uid,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    return send(res, 201, { id: proposalRef.id, status: 'pending' });
  } catch (error) {
    console.error('Marriage proposal API error:', error);
    return send(res, 500, { error: 'INTERNAL_ERROR' });
  }
}
