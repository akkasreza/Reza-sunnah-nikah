import { auth } from '../lib/firebase';

export type IntelligenceCollection =
  | 'verification_cases'
  | 'marriage_proposals'
  | 'guardian_records'
  | 'profile_correction_requests'
  | 'featured_profiles'
  | 'users'
  | 'duplicate_profiles'
  | 'suspension_history';

async function request<T>(method: 'GET' | 'POST' | 'PATCH', body?: Record<string, unknown>, collection?: IntelligenceCollection): Promise<T> {
  const user = auth.currentUser;
  if (!user) throw new Error('লগইন প্রয়োজন।');
  const token = await user.getIdToken();
  const url = new URL('/api/admin/intelligence', window.location.origin);
  if (collection) url.searchParams.set('collection', collection);
  const response = await fetch(url.toString(), {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(method !== 'GET' ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || 'সার্ভার অনুরোধ ব্যর্থ হয়েছে।');
  return result as T;
}

export async function fetchIntelligenceItems<T>(collection: IntelligenceCollection, limit = 30): Promise<T[]> {
  const user = auth.currentUser;
  if (!user) throw new Error('লগইন প্রয়োজন।');
  const token = await user.getIdToken();
  const url = new URL('/api/admin/intelligence', window.location.origin);
  url.searchParams.set('collection', collection);
  url.searchParams.set('limit', String(limit));
  const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || 'ডেটা লোড করা যায়নি।');
  return (result.items || []) as T[];
}

export function createIntelligenceItem(collection: IntelligenceCollection, data: Record<string, unknown>) {
  return request<{ id: string }>('POST', { collection, data });
}

export function updateIntelligenceItem(collection: IntelligenceCollection, id: string, data: Record<string, unknown>) {
  return request<{ ok: true }>('PATCH', { collection, id, data });
}

export async function submitMarriageProposal(targetProfileId: string, message: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('প্রস্তাব পাঠাতে লগইন করুন।');
  const token = await user.getIdToken();
  const response = await fetch('/api/marriage-proposals', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ targetProfileId, message }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errors: Record<string, string> = {
      PENDING_PROPOSAL_EXISTS: 'এই প্রোফাইলে আপনার একটি অপেক্ষমাণ প্রস্তাব ইতিমধ্যে আছে।',
      CANNOT_PROPOSE_TO_OWN_PROFILE: 'নিজের প্রোফাইলে প্রস্তাব পাঠানো যাবে না।',
      PROFILE_NOT_AVAILABLE: 'এই প্রোফাইলটি বর্তমানে প্রস্তাব গ্রহণের জন্য উপলব্ধ নয়।',
      ACCOUNT_NOT_ACTIVE: 'আপনার অ্যাকাউন্ট সক্রিয় নেই।',
    };
    throw new Error(errors[result.error] || result.error || 'প্রস্তাব পাঠানো যায়নি।');
  }
}
