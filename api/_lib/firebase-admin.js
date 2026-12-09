import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

function getServiceAccount() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON is not configured');
  const account = JSON.parse(raw);
  if (account.private_key) account.private_key = account.private_key.replace(/\\n/g, '\n');
  return account;
}

const app = getApps()[0] || initializeApp({ credential: cert(getServiceAccount()) });
export const adminAuth = getAuth(app);
const databaseId = (process.env.FIREBASE_DATABASE_ID || '').trim();
export const adminDb = databaseId && databaseId !== '(default)' ? getFirestore(app, databaseId) : getFirestore(app);
export { FieldValue };

const rateBuckets = new Map();
export function checkRateLimit(key, maxRequests = 30, windowMs = 60000) {
  const now = Date.now();
  const list = (rateBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
  if (list.length >= maxRequests) {
    rateBuckets.set(key, list);
    return false;
  }
  list.push(now);
  rateBuckets.set(key, list);
  if (rateBuckets.size > 5000) {
    for (const [k, v] of rateBuckets.entries()) {
      if (!v.length || now - v[v.length - 1] >= windowMs) rateBuckets.delete(k);
    }
  }
  return true;
}

const BOOTSTRAP_ADMINS = new Set(
  (process.env.BOOTSTRAP_SUPER_ADMIN_EMAILS || 'akkasreza01@gmail.com')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
);

const ROLE_DEFAULT_PERMISSIONS = {
  admin: ['*'], moderator: ['profiles','appeals','cms_read','notifications_read'],
  finance_manager: ['finance','notifications_read','login_history'],
  support_staff: ['appeals','notifications','notifications_read','login_history'],
};
export async function hasStaffPermission(auth, permission) {
  if (auth.role === 'super_admin') return true;
  const snap = await adminDb.collection('staff_permissions').doc(auth.uid).get();
  const permissions = snap.exists && Array.isArray(snap.get('permissions')) ? snap.get('permissions') : (ROLE_DEFAULT_PERMISSIONS[auth.role] || []);
  return permissions.includes('*') || permissions.includes('admin_core') || permissions.includes(permission);
}

export async function requireStaff(req, allowedRoles = []) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return { error: 'UNAUTHENTICATED', status: 401 };

  let decoded;
  try {
    decoded = await adminAuth.verifyIdToken(token, true);
  } catch {
    return { error: 'INVALID_TOKEN', status: 401 };
  }
  if (!decoded.email_verified) return { error: 'EMAIL_NOT_VERIFIED', status: 403 };

  const accountSnap = await adminDb.collection('users').doc(decoded.uid).get();
  if (accountSnap.exists && accountSnap.get('isActive') !== true) return { error: 'ACCOUNT_SUSPENDED', status: 403 };

  const bootstrapAdmin = BOOTSTRAP_ADMINS.has((decoded.email || '').toLowerCase());
  let role = bootstrapAdmin ? 'super_admin' : null;
  if (!role) {
    const roleSnap = await adminDb.collection('user_roles').doc(decoded.uid).get();
    if (roleSnap.exists) role = roleSnap.get('role');
  }
  if (!role || (allowedRoles.length && !allowedRoles.includes(role))) {
    return { error: 'FORBIDDEN', status: 403 };
  }
  return { uid: decoded.uid, email: decoded.email || '', role };
}
