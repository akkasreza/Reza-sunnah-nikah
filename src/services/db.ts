import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  DEFAULT_RECHARGE_PACKAGES,
  DEFAULT_SETTINGS,
  DEFAULT_SUBSCRIPTION_PLANS,
} from '../constants/bangladesh';
import type {
  AdminAuditLog,
  BiodataPrivateDetails,
  BiodataProfile,
  NotificationItem,
  PaymentMethod,
  PaymentRecord,
  PlanCode,
  ProfileFavourite,
  ProfileReport,
  ProfileStatus,
  ProfileUnlock,
  RechargePackage,
  StaffRole,
  SubscriptionPlan,
  SupportTicket,
  TicketCategory,
  TicketStatus,
  UnlockLevel,
  UserAccount,
  UserRoleRecord,
  UserSubscription,
  Wallet,
  WalletTransaction,
  WebsiteSettings,
} from '../types';

export const BOOTSTRAPPED_SUPER_ADMIN_EMAIL = 'akkasreza01@gmail.com';

function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function generateProfileCode(): string {
  const num = Math.floor(10000 + Math.random() * 89999);
  return `RSN-${num}`;
}

export function normalizeTxId(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
}

// ============================================================================
// 1. User Account, Wallet & Role Bootstrapping
// ============================================================================

export async function ensureUserAccountAndWallet(params: {
  uid: string;
  email: string;
  displayName: string;
}): Promise<{ account: UserAccount; wallet: Wallet; isNew: boolean }> {
  const userRef = doc(db, 'users', params.uid);
  const walletRef = doc(db, 'wallets', params.uid);
  let isNew = false;

  try {
    const [userSnap, walletSnap] = await Promise.all([
      getDoc(userRef),
      getDoc(walletRef),
    ]);

    let account: UserAccount;
    if (!userSnap.exists()) {
      isNew = true;
      const newAccount = {
        uid: params.uid,
        fullName: (params.displayName || 'New Member').slice(0, 120),
        email: params.email.slice(0, 160),
        mobile: '',
        gender: 'male' as const,
        accountType: 'self' as const,
        privacyHideProfile: false,
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(userRef, newAccount);
      account = { ...newAccount, createdAt: Timestamp.now(), updatedAt: Timestamp.now() };
    } else {
      account = userSnap.data() as UserAccount;
    }

    let wallet: Wallet;
    if (!walletSnap.exists()) {
      const newWallet = {
        userId: params.uid,
        balance: 0,
        totalRecharged: 0,
        totalSpent: 0,
        updatedAt: serverTimestamp(),
      };
      await setDoc(walletRef, newWallet);
      wallet = { ...newWallet, updatedAt: Timestamp.now() };
    } else {
      wallet = walletSnap.data() as Wallet;
    }

    if (isNew) {
      await createNotification({
        userId: params.uid,
        type: 'registration_success',
        title: 'রেজা সুন্নাহ নিকাহ-এ স্বাগতম',
        message:
          'আপনার অ্যাকাউন্ট সফলভাবে তৈরি হয়েছে। এখন আপনার প্রোফাইল তথ্য সম্পূর্ণ করুন এবং ৯ ধাপের বায়োডাটা জমা দিন।',
      });
    }

    return { account, wallet, isNew };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${params.uid}`);
  }
}

export async function updateUserAccount(
  uid: string,
  updates: Pick<
    UserAccount,
    'fullName' | 'mobile' | 'gender' | 'accountType' | 'privacyHideProfile'
  >
): Promise<void> {
  const userRef = doc(db, 'users', uid);
  try {
    await updateDoc(userRef, {
      fullName: updates.fullName.trim().slice(0, 120),
      mobile: updates.mobile.trim().slice(0, 25),
      gender: updates.gender,
      accountType: updates.accountType,
      privacyHideProfile: Boolean(updates.privacyHideProfile),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function fetchUserStaffRole(
  uid: string,
  email: string | null | undefined,
  emailVerified: boolean | undefined
): Promise<StaffRole | null> {
  if (emailVerified && email === BOOTSTRAPPED_SUPER_ADMIN_EMAIL) {
    return 'super_admin';
  }
  try {
    const snap = await getDoc(doc(db, 'user_roles', uid));
    if (snap.exists()) {
      return (snap.data() as UserRoleRecord).role;
    }
    return null;
  } catch {
    return null;
  }
}

// ============================================================================
// 2. Platform Settings, Packages & Subscription Plans
// ============================================================================

export async function fetchWebsiteSettings(): Promise<WebsiteSettings> {
  try {
    const snap = await getDoc(doc(db, 'website_settings', 'global'));
    if (snap.exists()) {
      return snap.data() as WebsiteSettings;
    }
    return DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function fetchRechargePackages(includeInactive = false): Promise<RechargePackage[]> {
  try {
    const q = includeInactive
      ? query(collection(db, 'recharge_packages'), limit(20))
      : query(collection(db, 'recharge_packages'), where('isActive', '==', true), limit(20));
    const snap = await getDocs(q);
    if (snap.empty) return DEFAULT_RECHARGE_PACKAGES;
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<RechargePackage, 'id'>) }))
      .sort((a, b) => a.sortOrder - b.sortOrder);
  } catch {
    return DEFAULT_RECHARGE_PACKAGES;
  }
}

export async function fetchSubscriptionPlans(includeInactive = false): Promise<SubscriptionPlan[]> {
  try {
    const q = includeInactive
      ? query(collection(db, 'subscription_plans'), limit(10))
      : query(collection(db, 'subscription_plans'), where('isActive', '==', true), limit(10));
    const snap = await getDocs(q);
    if (snap.empty) return DEFAULT_SUBSCRIPTION_PLANS;
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<SubscriptionPlan, 'id'>) }))
      .sort((a, b) => a.sortOrder - b.sortOrder);
  } catch {
    return DEFAULT_SUBSCRIPTION_PLANS;
  }
}

// ============================================================================
// 3. Matrimonial Biodata CRUD & Search
// ============================================================================

export async function fetchApprovedProfiles(maxCount = 100): Promise<BiodataProfile[]> {
  try {
    const q = query(
      collection(db, 'profiles'),
      where('status', '==', 'approved'),
      limit(maxCount)
    );
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<BiodataProfile, 'id'>),
    }));
    const now = Date.now();
    const available = list.filter(profile => { const exp = profile.expiresAt?.toMillis ? profile.expiresAt.toMillis() : profile.expiresAt?.seconds ? profile.expiresAt.seconds * 1000 : profile.expiresAt ? new Date(profile.expiresAt).getTime() : 0; return !exp || exp > now; });
    return available.sort((a, b) => {
      const aSec = a.createdAt?.seconds || 0;
      const bSec = b.createdAt?.seconds || 0;
      return bSec - aSec;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'profiles');
  }
}

export async function fetchActiveFeaturedProfiles(): Promise<BiodataProfile[]> {
  try {
    const featuredQuery = query(
      collection(db, 'featured_profiles'),
      where('status', '==', 'active'),
      where('isActive', '==', true),
      limit(20)
    );
    const featuredSnap = await getDocs(featuredQuery);
    const now = Date.now();
    const featuredRows = featuredSnap.docs
      .map(d => ({ id: d.id, ...(d.data() as Record<string, any>) }))
      .filter(item => !item.endsAt || new Date(item.endsAt).getTime() >= now)
      .sort((a, b) => Number(b.priority || 0) - Number(a.priority || 0));
    const profileSnaps = await Promise.all(featuredRows.map(item => getDoc(doc(db, 'profiles', item.profileId))));
    return profileSnaps
      .filter(snap => { if (!snap.exists() || snap.data()?.status !== 'approved') return false; const exp=snap.data()?.expiresAt; const ms=exp?.toMillis?exp.toMillis():exp?.seconds?exp.seconds*1000:exp?new Date(exp).getTime():0; return !ms || ms>Date.now(); })
      .map(snap => ({ id: snap.id, ...(snap.data() as Omit<BiodataProfile, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'featured_profiles');
  }
}

export async function fetchMyProfiles(uid: string): Promise<BiodataProfile[]> {
  try {
    const q = query(
      collection(db, 'profiles'),
      where('userId', '==', uid),
      limit(10)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<BiodataProfile, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'profiles');
  }
}

export async function fetchProfileById(profileId: string): Promise<BiodataProfile | null> {
  try {
    const snap = await getDoc(doc(db, 'profiles', profileId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<BiodataProfile, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `profiles/${profileId}`);
  }
}

export async function fetchUnlockedPrivateDetails(
  profileId: string
): Promise<BiodataPrivateDetails | null> {
  try {
    const snap = await getDoc(doc(db, 'profiles', profileId, 'private', 'details'));
    if (!snap.exists()) return null;
    return snap.data() as BiodataPrivateDetails;
  } catch {
    return null;
  }
}

export async function submitNewBiodata(params: {
  uid: string;
  publicData: Omit<
    BiodataProfile,
    'id' | 'userId' | 'profileCode' | 'status' | 'rejectionReason' | 'isVerified' | 'viewsCount' | 'createdAt' | 'updatedAt'
  >;
  privateData: Omit<BiodataPrivateDetails, 'userId' | 'updatedAt'>;
}): Promise<{ profileId: string; profileCode: string }> {
  if (params.publicData.age < 18) {
    throw new Error('১৮ বছরের কম বয়সীদের বিবাহের বায়োডাটা গ্রহণ করা হয় না।');
  }

  const profileId = makeSafeId('bio');
  const profileCode = generateProfileCode();

  const batch = writeBatch(db);
  const profileRef = doc(db, 'profiles', profileId);
  const privateRef = doc(db, 'profiles', profileId, 'private', 'details');

  batch.set(profileRef, {
    userId: params.uid,
    profileCode,
    displayName: params.publicData.displayName.trim().slice(0, 100),
    gender: params.publicData.gender,
    dateOfBirth: params.publicData.dateOfBirth.slice(0, 20),
    age: Number(params.publicData.age),
    height: params.publicData.height.slice(0, 30),
    maritalStatus: params.publicData.maritalStatus,
    category: params.publicData.category,
    division: params.publicData.division.slice(0, 60),
    district: params.publicData.district.slice(0, 60),
    upazila: (params.publicData.upazila || '').slice(0, 80),
    permanentDistrict: params.publicData.permanentDistrict.slice(0, 60),
    profession: params.publicData.profession.trim().slice(0, 100),
    shortIntro: params.publicData.shortIntro.trim().slice(0, 500),
    education: params.publicData.education,
    religiousInfo: params.publicData.religiousInfo,
    familyInfo: params.publicData.familyInfo,
    preferences: params.publicData.preferences,
    expectations: params.publicData.expectations,
    photoUrl: (params.publicData.photoUrl || '').slice(0, 1000),
    showPhotoPublicly: Boolean(params.publicData.showPhotoPublicly),
    photoConsentAccepted: Boolean(params.publicData.photoConsentAccepted),
    allowWhatsappContact: Boolean(params.publicData.allowWhatsappContact),
    status: 'pending',
    rejectionReason: '',
    isVerified: false,
    viewsCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(privateRef, {
    userId: params.uid,
    fullLegalName: params.privateData.fullLegalName.trim().slice(0, 120),
    guardianName: params.privateData.guardianName.trim().slice(0, 120),
    guardianRelation: params.privateData.guardianRelation.trim().slice(0, 60),
    guardianPhone: params.privateData.guardianPhone.trim().slice(0, 25),
    whatsappNumber: (params.privateData.whatsappNumber || '').trim().slice(0, 25),
    allowDirectWhatsapp: Boolean(params.privateData.allowDirectWhatsapp),
    currentFullAddress: params.privateData.currentFullAddress.trim().slice(0, 300),
    permanentFullAddress: params.privateData.permanentFullAddress.trim().slice(0, 300),
    nidLastFour: (params.privateData.nidLastFour || '').trim().slice(0, 10),
    additionalNotes: (params.privateData.additionalNotes || '').trim().slice(0, 600),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    await createNotification({
      userId: params.uid,
      type: 'profile_submitted',
      title: 'বায়োডাটা সফলভাবে জমা হয়েছে',
      message: `আপনার বায়োডাটা (${profileCode}) অ্যাডমিন অনুমোদনের জন্য অপেক্ষমাণ রয়েছে। অনুমোদন হলে আপনাকে জানানো হবে।`,
    });
    return { profileId, profileCode };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `profiles/${profileId}`);
  }
}

export async function updateOwnBiodata(params: {
  profileId: string;
  uid: string;
  publicData: Omit<
    BiodataProfile,
    'id' | 'userId' | 'profileCode' | 'status' | 'rejectionReason' | 'isVerified' | 'viewsCount' | 'createdAt' | 'updatedAt'
  >;
  privateData?: Omit<BiodataPrivateDetails, 'userId' | 'updatedAt'>;
  nextStatus?: 'pending' | 'hidden';
}): Promise<void> {
  if (params.publicData.age < 18) {
    throw new Error('১৮ বছরের কম বয়সীদের প্রোফাইল অনুমোদিত নয়।');
  }
  const batch = writeBatch(db);
  batch.update(doc(db, 'profiles', params.profileId), {
    displayName: params.publicData.displayName.trim().slice(0, 100),
    gender: params.publicData.gender,
    dateOfBirth: params.publicData.dateOfBirth.slice(0, 20),
    age: Number(params.publicData.age),
    height: params.publicData.height.slice(0, 30),
    maritalStatus: params.publicData.maritalStatus,
    category: params.publicData.category,
    division: params.publicData.division.slice(0, 60),
    district: params.publicData.district.slice(0, 60),
    upazila: (params.publicData.upazila || '').slice(0, 80),
    permanentDistrict: params.publicData.permanentDistrict.slice(0, 60),
    profession: params.publicData.profession.trim().slice(0, 100),
    shortIntro: params.publicData.shortIntro.trim().slice(0, 500),
    education: params.publicData.education,
    religiousInfo: params.publicData.religiousInfo,
    familyInfo: params.publicData.familyInfo,
    preferences: params.publicData.preferences,
    expectations: params.publicData.expectations,
    photoUrl: (params.publicData.photoUrl || '').slice(0, 1000),
    showPhotoPublicly: Boolean(params.publicData.showPhotoPublicly),
    photoConsentAccepted: Boolean(params.publicData.photoConsentAccepted),
    allowWhatsappContact: Boolean(params.publicData.allowWhatsappContact),
    status: params.nextStatus || 'pending',
    updatedAt: serverTimestamp(),
  });

  if (params.privateData) {
    batch.update(doc(db, 'profiles', params.profileId, 'private', 'details'), {
      fullLegalName: params.privateData.fullLegalName.trim().slice(0, 120),
      guardianName: params.privateData.guardianName.trim().slice(0, 120),
      guardianRelation: params.privateData.guardianRelation.trim().slice(0, 60),
      guardianPhone: params.privateData.guardianPhone.trim().slice(0, 25),
      whatsappNumber: (params.privateData.whatsappNumber || '').trim().slice(0, 25),
      allowDirectWhatsapp: Boolean(params.privateData.allowDirectWhatsapp),
      currentFullAddress: params.privateData.currentFullAddress.trim().slice(0, 300),
      permanentFullAddress: params.privateData.permanentFullAddress.trim().slice(0, 300),
      nidLastFour: (params.privateData.nidLastFour || '').trim().slice(0, 10),
      additionalNotes: (params.privateData.additionalNotes || '').trim().slice(0, 600),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `profiles/${params.profileId}`);
  }
}

export async function setOwnProfileVisibility(
  profileId: string,
  hide: boolean
): Promise<void> {
  try {
    await updateDoc(doc(db, 'profiles', profileId), {
      status: hide ? 'hidden' : 'pending',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `profiles/${profileId}`);
  }
}

export async function incrementProfileViewCount(profileId: string, currentViews: number): Promise<void> {
  try {
    await updateDoc(doc(db, 'profiles', profileId), {
      viewsCount: currentViews + 1,
    });
  } catch {
    // Non-critical analytics update
  }
}

// ============================================================================
// 4. Favourites
// ============================================================================

export async function fetchUserFavourites(uid: string): Promise<ProfileFavourite[]> {
  try {
    const q = query(
      collection(db, 'profile_favourites'),
      where('userId', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ProfileFavourite, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'profile_favourites');
  }
}

export async function toggleProfileFavourite(
  uid: string,
  profileId: string,
  profileCode: string,
  currentlySaved: boolean
): Promise<boolean> {
  const favId = `${uid}_${profileId}`;
  const ref = doc(db, 'profile_favourites', favId);
  try {
    if (currentlySaved) {
      await deleteDoc(ref);
      return false;
    } else {
      await setDoc(ref, {
        userId: uid,
        profileId,
        profileCode,
        createdAt: serverTimestamp(),
      });
      return true;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `profile_favourites/${favId}`);
  }
}

// ============================================================================
// 5. Atomic Profile Unlock (Wallet OR Active Subscription Quota)
// ============================================================================

export async function fetchUserUnlocks(uid: string): Promise<ProfileUnlock[]> {
  try {
    const q = query(
      collection(db, 'profile_unlocks'),
      where('userId', '==', uid),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ProfileUnlock, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'profile_unlocks');
  }
}

export async function unlockProfileAtomic(params: {
  uid: string;
  profileId: string;
  profileCode: string;
  level: UnlockLevel;
  costCredits: number;
  useSubscriptionId?: string;
}): Promise<{ alreadyUnlocked: boolean; unlock: ProfileUnlock }> {
  const unlockId = `${params.uid}_${params.profileId}`;
  const unlockRef = doc(db, 'profile_unlocks', unlockId);
  const walletRef = doc(db, 'wallets', params.uid);
  const txId = makeSafeId('wtx');
  const txRef = doc(db, 'wallet_transactions', txId);

  try {
    const outcome = await runTransaction(db, async (transaction) => {
      const existingUnlockSnap = await transaction.get(unlockRef);
      if (existingUnlockSnap.exists()) {
        const existing = existingUnlockSnap.data() as Omit<ProfileUnlock, 'id'>;
        // Never double-charge for same or lower unlock level
        if (
          existing.unlockLevel === params.level ||
          existing.unlockLevel === 'complete' ||
          existing.unlockLevel === 'pdf'
        ) {
          return {
            alreadyUnlocked: true,
            unlock: { id: unlockId, ...existing },
          };
        }
        // Upgrade detailed -> complete/pdf by charging only the delta if needed
        const walletSnap = await transaction.get(walletRef);
        if (!walletSnap.exists()) throw new Error('ওয়ালেট পাওয়া যায়নি।');
        const wallet = walletSnap.data() as Wallet;
        const delta = Math.max(1, params.costCredits);
        if (wallet.balance < delta) {
          throw new Error('পর্যাপ্ত ওয়ালেট ক্রেডিট নেই। অনুগ্রহ করে ওয়ালেট রিচার্জ করুন।');
        }
        const newBal = wallet.balance - delta;
        transaction.update(walletRef, {
          balance: newBal,
          totalSpent: wallet.totalSpent + delta,
          updatedAt: serverTimestamp(),
        });
        transaction.set(txRef, {
          userId: params.uid,
          type: params.level === 'pdf' ? 'pdf_debit' : 'unlock_debit',
          amount: delta,
          balanceBefore: wallet.balance,
          balanceAfter: newBal,
          referenceId: params.profileId,
          description: `প্রোফাইল ${params.profileCode} আপগ্রেড (${params.level})`,
          createdAt: serverTimestamp(),
        });
        const nextCredits = existing.creditsSpent + delta;
        transaction.update(unlockRef, {
          unlockLevel: params.level,
          creditsSpent: nextCredits,
          transactionId: txId,
        });
        return {
          alreadyUnlocked: false,
          unlock: {
            id: unlockId,
            ...existing,
            unlockLevel: params.level,
            creditsSpent: nextCredits,
            transactionId: txId,
          },
        };
      }

      // First time unlock — Option A: Active Subscription Quota
      if (params.useSubscriptionId) {
        const subRef = doc(db, 'subscriptions', params.useSubscriptionId);
        const subSnap = await transaction.get(subRef);
        if (!subSnap.exists()) {
          throw new Error('সক্রিয় সাবস্ক্রিপশন পাওয়া যায়নি।');
        }
        const sub = subSnap.data() as UserSubscription;
        if (sub.status !== 'active' || sub.unlocksUsed >= sub.unlocksTotal) {
          throw new Error('আপনার সাবস্ক্রিপশনের আনলক সীমা শেষ হয়ে গেছে।');
        }
        const expMs = sub.expiresAt?.toMillis ? sub.expiresAt.toMillis() : 0;
        if (expMs && expMs < Date.now()) {
          throw new Error('আপনার সাবস্ক্রিপশনের মেয়াদ শেষ হয়ে গেছে। ওয়ালেট ক্রেডিট ব্যবহার করুন।');
        }
        transaction.update(subRef, {
          unlocksUsed: sub.unlocksUsed + 1,
          updatedAt: serverTimestamp(),
        });
        const unlockDoc = {
          userId: params.uid,
          profileId: params.profileId,
          profileCode: params.profileCode,
          unlockLevel: params.level,
          creditsSpent: 0,
          usedSubscription: true,
          transactionId: params.useSubscriptionId,
          createdAt: serverTimestamp(),
        };
        transaction.set(unlockRef, unlockDoc);
        return {
          alreadyUnlocked: false,
          unlock: { id: unlockId, ...unlockDoc, createdAt: Timestamp.now() },
        };
      }

      // Option B: Atomic Wallet Credit Deduction
      const walletSnap = await transaction.get(walletRef);
      if (!walletSnap.exists()) {
        throw new Error('ওয়ালেট পাওয়া যায়নি।');
      }
      const wallet = walletSnap.data() as Wallet;
      if (wallet.balance < params.costCredits) {
        throw new Error(
          `পর্যাপ্ত ক্রেডিট নেই। প্রয়োজন ${params.costCredits} ক্রেডিট, বর্তমান ব্যালেন্স ${wallet.balance} ক্রেডিট।`
        );
      }

      const balanceBefore = wallet.balance;
      const balanceAfter = balanceBefore - params.costCredits;

      transaction.update(walletRef, {
        balance: balanceAfter,
        totalSpent: wallet.totalSpent + params.costCredits,
        updatedAt: serverTimestamp(),
      });

      transaction.set(txRef, {
        userId: params.uid,
        type: params.level === 'pdf' ? 'pdf_debit' : 'unlock_debit',
        amount: params.costCredits,
        balanceBefore,
        balanceAfter,
        referenceId: params.profileId,
        description: `প্রোফাইল ${params.profileCode} আনলক (${params.level})`,
        createdAt: serverTimestamp(),
      });

      const unlockDoc = {
        userId: params.uid,
        profileId: params.profileId,
        profileCode: params.profileCode,
        unlockLevel: params.level,
        creditsSpent: params.costCredits,
        usedSubscription: false,
        transactionId: txId,
        createdAt: serverTimestamp(),
      };
      transaction.set(unlockRef, unlockDoc);

      return {
        alreadyUnlocked: false,
        unlock: { id: unlockId, ...unlockDoc, createdAt: Timestamp.now() },
      };
    });

    if (!outcome.alreadyUnlocked) {
      await createNotification({
        userId: params.uid,
        type: 'profile_unlocked',
        title: `প্রোফাইল ${params.profileCode} আনলক সম্পন্ন`,
        message: params.useSubscriptionId
          ? `সাবস্ক্রিপশন কোটা ব্যবহার করে প্রোফাইল ${params.profileCode} সফলভাবে আনলক করা হয়েছে।`
          : `${params.costCredits} ক্রেডিট ব্যয় করে প্রোফাইল ${params.profileCode} সফলভাবে আনলক হয়েছে।`,
      });
    }

    return outcome;
  } catch (error) {
    if (error instanceof Error && /ক্রেডিট|ওয়ালেট|সাবস্ক্রিপশন/.test(error.message)) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `profile_unlocks/${unlockId}`);
  }
}

// ============================================================================
// 6. Wallet, Payments (Idempotent Manual Verification) & Subscriptions
// ============================================================================

export async function fetchUserWallet(uid: string): Promise<Wallet | null> {
  try {
    const snap = await getDoc(doc(db, 'wallets', uid));
    return snap.exists() ? (snap.data() as Wallet) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `wallets/${uid}`);
  }
}

export async function fetchUserTransactions(uid: string): Promise<WalletTransaction[]> {
  try {
    const q = query(
      collection(db, 'wallet_transactions'),
      where('userId', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<WalletTransaction, 'id'>) }))
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'wallet_transactions');
  }
}

export async function fetchUserPayments(uid: string): Promise<PaymentRecord[]> {
  try {
    const q = query(
      collection(db, 'payments'),
      where('userId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentRecord, 'id'>) }))
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'payments');
  }
}

export async function submitManualPayment(params: {
  uid: string;
  userEmail: string;
  purpose: 'wallet_recharge' | 'subscription';
  packageId: string;
  packageName: string;
  amountBdt: number;
  creditsAmount: number;
  method: PaymentMethod;
  senderNumber: string;
  transactionId: string;
}): Promise<string> {
  const normalizedTx = normalizeTxId(params.transactionId);
  if (normalizedTx.length < 4) {
    throw new Error('সঠিক Transaction ID (কমপক্ষে ৪ অক্ষর) প্রদান করুন।');
  }

  const paymentId = makeSafeId('pay');
  const paymentRef = doc(db, 'payments', paymentId);
  const txLockRef = doc(db, 'payment_tx_refs', normalizedTx);

  try {
    await runTransaction(db, async (transaction) => {
      const existingLock = await transaction.get(txLockRef);
      if (existingLock.exists()) {
        throw new Error(
          'এই Transaction ID পূর্বেই ব্যবহৃত হয়েছে! প্রতিটি পেমেন্টের জন্য ইউনিক Transaction ID প্রয়োজন।'
        );
      }

      transaction.set(txLockRef, {
        paymentId,
        userId: params.uid,
        createdAt: serverTimestamp(),
      });

      transaction.set(paymentRef, {
        userId: params.uid,
        userEmail: params.userEmail.slice(0, 160),
        purpose: params.purpose,
        packageId: params.packageId.slice(0, 128),
        packageName: params.packageName.slice(0, 80),
        amountBdt: Number(params.amountBdt),
        creditsAmount: Number(params.creditsAmount),
        method: params.method,
        senderNumber: params.senderNumber.trim().slice(0, 30),
        transactionId: normalizedTx,
        status: 'pending',
        reviewedBy: '',
        reviewNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    await createNotification({
      userId: params.uid,
      type: 'payment_pending',
      title: 'পেমেন্ট যাচাইয়ের জন্য গৃহীত হয়েছে',
      message: `আপনার ${params.packageName} (৳${params.amountBdt}, TrxID: ${normalizedTx}) পেমেন্ট অ্যাডমিন যাচাইয়ের অপেক্ষায় রয়েছে। যাচাই সম্পন্ন হলে ক্রেডিট যুক্ত হবে।`,
    });

    return paymentId;
  } catch (error) {
    if (error instanceof Error && /Transaction ID/.test(error.message)) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, `payments/${paymentId}`);
  }
}

export async function fetchUserSubscriptions(uid: string): Promise<UserSubscription[]> {
  try {
    const q = query(
      collection(db, 'subscriptions'),
      where('userId', '==', uid),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<UserSubscription, 'id'>) }))
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'subscriptions');
  }
}

export async function activateSubscriptionWithWallet(params: {
  uid: string;
  plan: SubscriptionPlan;
}): Promise<string> {
  const subId = makeSafeId('sub');
  const txId = makeSafeId('wtx');
  const subRef = doc(db, 'subscriptions', subId);
  const walletRef = doc(db, 'wallets', params.uid);
  const txRef = doc(db, 'wallet_transactions', txId);

  const nowDate = new Date();
  const expDate = new Date(nowDate.getTime() + params.plan.durationDays * 86400 * 1000);

  try {
    await runTransaction(db, async (transaction) => {
      if (params.plan.code !== 'FREE' && params.plan.priceBdt > 0) {
        const walletSnap = await transaction.get(walletRef);
        if (!walletSnap.exists()) throw new Error('ওয়ালেট পাওয়া যায়নি।');
        const wallet = walletSnap.data() as Wallet;
        if (wallet.balance < params.plan.priceBdt) {
          throw new Error(
            `মেম্বারশিপ সক্রিয় করতে ${params.plan.priceBdt} ওয়ালেট ক্রেডিট প্রয়োজন। অনুগ্রহ করে আগে ওয়ালেট রিচার্জ করুন।`
          );
        }
        const balanceAfter = wallet.balance - params.plan.priceBdt;
        transaction.update(walletRef, {
          balance: balanceAfter,
          totalSpent: wallet.totalSpent + params.plan.priceBdt,
          updatedAt: serverTimestamp(),
        });
        transaction.set(txRef, {
          userId: params.uid,
          type: 'subscription_debit',
          amount: params.plan.priceBdt,
          balanceBefore: wallet.balance,
          balanceAfter,
          referenceId: subId,
          description: `${params.plan.nameBn} (${params.plan.code}) সাবস্ক্রিপশন সক্রিয়করণ`,
          createdAt: serverTimestamp(),
        });
      }

      transaction.set(subRef, {
        userId: params.uid,
        planCode: params.plan.code,
        planName: params.plan.nameBn,
        status: 'active',
        unlocksTotal: params.plan.unlockLimit,
        unlocksUsed: 0,
        startsAt: Timestamp.fromDate(nowDate),
        expiresAt: Timestamp.fromDate(expDate),
        paymentId: params.plan.code === 'FREE' ? '' : txId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    await createNotification({
      userId: params.uid,
      type: 'membership_activated',
      title: `${params.plan.nameBn} সক্রিয় হয়েছে`,
      message: `আপনার ${params.plan.nameBn} সফলভাবে চালু হয়েছে। মেয়াদ ${params.plan.durationDays} দিন ও আনলক সুবিধা ${params.plan.unlockLimit}টি। আপনার অবশিষ্ট ওয়ালেট ব্যালেন্স সম্পূর্ণ সুরক্ষিত রয়েছে।`,
    });

    return subId;
  } catch (error) {
    if (error instanceof Error && /ক্রেডিট|ওয়ালেট/.test(error.message)) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, `subscriptions/${subId}`);
  }
}

// ============================================================================
// 7. Notifications, Support Tickets & Reports
// ============================================================================

export async function createNotification(params: {
  userId: string;
  type: string;
  title: string;
  message: string;
}): Promise<void> {
  const notifId = makeSafeId('ntf');
  try {
    await setDoc(doc(db, 'notifications', notifId), {
      userId: params.userId,
      type: params.type.slice(0, 60),
      title: params.title.slice(0, 140),
      message: params.message.slice(0, 500),
      isRead: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `notifications/${notifId}`);
  }
}

export async function fetchUserNotifications(uid: string): Promise<NotificationItem[]> {
  try {
    const q = query(
      collection(db, 'notifications'),
      where('userId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationItem, 'id'>) }))
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'notifications');
  }
}

export async function markNotificationRead(notifId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notifId), { isRead: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notifId}`);
  }
}

export async function createSupportTicket(params: {
  uid: string;
  userName: string;
  userEmail: string;
  category: TicketCategory;
  subject: string;
  message: string;
}): Promise<string> {
  const ticketId = makeSafeId('tkt');
  try {
    await setDoc(doc(db, 'support_tickets', ticketId), {
      userId: params.uid,
      userName: params.userName.slice(0, 120),
      userEmail: params.userEmail.slice(0, 160),
      category: params.category,
      subject: params.subject.trim().slice(0, 160),
      message: params.message.trim().slice(0, 2000),
      status: 'open',
      adminReply: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ticketId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `support_tickets/${ticketId}`);
  }
}

export async function fetchUserSupportTickets(uid: string): Promise<SupportTicket[]> {
  try {
    const q = query(
      collection(db, 'support_tickets'),
      where('userId', '==', uid),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<SupportTicket, 'id'>) }))
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'support_tickets');
  }
}

export async function submitProfileReport(params: {
  reporterUserId: string;
  profileId: string;
  profileCode: string;
  reason: string;
  details: string;
}): Promise<void> {
  const reportId = makeSafeId('rep');
  try {
    await setDoc(doc(db, 'profile_reports', reportId), {
      reporterUserId: params.reporterUserId,
      profileId: params.profileId,
      profileCode: params.profileCode,
      reason: params.reason.trim().slice(0, 120),
      details: params.details.trim().slice(0, 1000),
      status: 'open',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `profile_reports/${reportId}`);
  }
}

// ============================================================================
// 8. Admin Operations + Immutable Audit Logging
// ============================================================================

export async function writeAuditLog(params: {
  actorUid: string;
  actorEmail: string;
  actorRole: StaffRole;
  action: string;
  targetCollection: string;
  targetId: string;
  summary: string;
}): Promise<void> {
  const logId = makeSafeId('log');
  try {
    await setDoc(doc(db, 'admin_audit_logs', logId), {
      actorUid: params.actorUid,
      actorEmail: params.actorEmail.slice(0, 160),
      actorRole: params.actorRole,
      action: params.action.slice(0, 100),
      targetCollection: params.targetCollection.slice(0, 80),
      targetId: params.targetId.slice(0, 128),
      summary: params.summary.slice(0, 500),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `admin_audit_logs/${logId}`);
  }
}

export async function adminFetchAllProfiles(): Promise<BiodataProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'profiles'), limit(200)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<BiodataProfile, 'id'>) }))
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'profiles');
  }
}

export async function adminModerateProfile(params: {
  profile: BiodataProfile;
  status: ProfileStatus;
  isVerified: boolean;
  rejectionReason?: string;
  actor: { uid: string; email: string; role: StaffRole };
}): Promise<void> {
  try {
    await updateDoc(doc(db, 'profiles', params.profile.id), {
      status: params.status,
      isVerified: params.isVerified,
      rejectionReason: (params.rejectionReason || '').slice(0, 400),
      updatedAt: serverTimestamp(),
    });

    if (params.status === 'approved') {
      await createNotification({
        userId: params.profile.userId,
        type: 'profile_approved',
        title: `আপনার বায়োডাটা (${params.profile.profileCode}) অনুমোদিত হয়েছে`,
        message: params.isVerified
          ? 'অভিনন্দন! আপনার বায়োডাটা অনুমোদিত ও ভেরিফাইড ব্যাজসহ প্রকাশিত হয়েছে।'
          : 'অভিনন্দন! আপনার বায়োডাটা অনুমোদিত হয়ে পাবলিক তালিকায় যুক্ত হয়েছে।',
      });
    } else if (params.status === 'rejected') {
      await createNotification({
        userId: params.profile.userId,
        type: 'profile_rejected',
        title: `বায়োডাটা (${params.profile.profileCode}) সংশোধন প্রয়োজন`,
        message: `কারণ: ${params.rejectionReason || 'তথ্য অসম্পূর্ণ বা নীতিমালা পরিপন্থী।'} অনুগ্রহ করে আপডেট করে পুনরায় জমা দিন।`,
      });
    }

    await writeAuditLog({
      actorUid: params.actor.uid,
      actorEmail: params.actor.email,
      actorRole: params.actor.role,
      action: `profile_${params.status}`,
      targetCollection: 'profiles',
      targetId: params.profile.id,
      summary: `Profile ${params.profile.profileCode} -> status=${params.status}, verified=${params.isVerified}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `profiles/${params.profile.id}`);
  }
}

export async function adminDeleteProfile(
  profile: BiodataProfile,
  actor: { uid: string; email: string; role: StaffRole }
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'profiles', profile.id, 'private', 'details'));
    await deleteDoc(doc(db, 'profiles', profile.id));
    await writeAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'profile_deleted',
      targetCollection: 'profiles',
      targetId: profile.id,
      summary: `Deleted profile ${profile.profileCode}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `profiles/${profile.id}`);
  }
}

export async function adminFetchAllPayments(): Promise<PaymentRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'payments'), limit(200)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentRecord, 'id'>) }))
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'payments');
  }
}

// Finance approvals, refunds, and manual wallet adjustments are intentionally not
// performed through the browser Firestore SDK. Use src/services/financeApi.ts,
// which calls the authenticated Vercel API backed by Firebase Admin SDK.

export async function adminFetchDashboardDatasets(role: StaffRole) {
  const canMod = role === 'super_admin' || role === 'admin' || role === 'moderator';
  const canFin = role === 'super_admin' || role === 'admin' || role === 'finance_manager';
  const canSup = role === 'super_admin' || role === 'admin' || role === 'support_staff';
  const isAdm = role === 'super_admin' || role === 'admin';

  const safeDocs = async <T,>(colName: string, allowed: boolean, lim = 200): Promise<T[]> => {
    if (!allowed) return [];
    try {
      const snap = await getDocs(query(collection(db, colName), limit(lim)));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() } as T));
    } catch {
      return [];
    }
  };

  const [
    users,
    profiles,
    payments,
    wallets,
    transactions,
    subscriptions,
    tickets,
    reports,
    roles,
    auditLogs,
  ] = await Promise.all([
    safeDocs<UserAccount>('users', isAdm),
    safeDocs<BiodataProfile>('profiles', canMod || isAdm),
    safeDocs<PaymentRecord>('payments', canFin),
    safeDocs<Wallet>('wallets', canFin),
    safeDocs<WalletTransaction>('wallet_transactions', canFin),
    safeDocs<UserSubscription>('subscriptions', canFin),
    safeDocs<SupportTicket>('support_tickets', canSup),
    safeDocs<ProfileReport>('profile_reports', canMod),
    safeDocs<UserRoleRecord>('user_roles', isAdm),
    safeDocs<AdminAuditLog>('admin_audit_logs', true, 120),
  ]);

  return {
    users,
    profiles: profiles.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)),
    payments: payments.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)),
    wallets,
    transactions: transactions.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)),
    subscriptions,
    tickets: tickets.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)),
    reports: reports.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)),
    roles,
    auditLogs: auditLogs.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)),
  };
}

export async function adminSaveWebsiteSettings(
  settings: Omit<WebsiteSettings, 'updatedAt'>,
  actor: { uid: string; email: string; role: StaffRole }
): Promise<void> {
  try {
    await setDoc(doc(db, 'website_settings', 'global'), {
      ...settings,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'settings_updated',
      targetCollection: 'website_settings',
      targetId: 'global',
      summary: `Updated pricing (${settings.detailedUnlockCredits}/${settings.completeUnlockCredits}/${settings.pdfDownloadCredits}) & site settings`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'website_settings/global');
  }
}

export async function adminSaveRechargePackage(
  pkg: RechargePackage,
  actor: { uid: string; email: string; role: StaffRole }
): Promise<void> {
  try {
    await setDoc(doc(db, 'recharge_packages', pkg.id), {
      name: pkg.name,
      nameBn: pkg.nameBn,
      priceBdt: Number(pkg.priceBdt),
      credits: Number(pkg.credits),
      bonusCredits: Number(pkg.bonusCredits),
      isActive: Boolean(pkg.isActive),
      sortOrder: Number(pkg.sortOrder),
    });
    await writeAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'recharge_package_saved',
      targetCollection: 'recharge_packages',
      targetId: pkg.id,
      summary: `Saved package ${pkg.name} (৳${pkg.priceBdt} -> ${pkg.credits}+${pkg.bonusCredits} credits)`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `recharge_packages/${pkg.id}`);
  }
}

export async function adminSaveSubscriptionPlan(
  plan: SubscriptionPlan,
  actor: { uid: string; email: string; role: StaffRole }
): Promise<void> {
  try {
    await setDoc(doc(db, 'subscription_plans', plan.code), {
      code: plan.code,
      nameBn: plan.nameBn,
      priceBdt: Number(plan.priceBdt),
      durationDays: Number(plan.durationDays),
      unlockLimit: Number(plan.unlockLimit),
      features: plan.features,
      isActive: Boolean(plan.isActive),
      sortOrder: Number(plan.sortOrder),
    });
    await writeAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'subscription_plan_saved',
      targetCollection: 'subscription_plans',
      targetId: plan.code,
      summary: `Saved plan ${plan.code} (৳${plan.priceBdt}, ${plan.durationDays}d, ${plan.unlockLimit} unlocks)`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `subscription_plans/${plan.code}`);
  }
}

export async function adminAssignStaffRole(params: {
  targetUid: string;
  targetEmail: string;
  role: StaffRole;
  actor: { uid: string; email: string; role: StaffRole };
}): Promise<void> {
  try {
    await setDoc(doc(db, 'user_roles', params.targetUid), {
      uid: params.targetUid,
      email: params.targetEmail.trim().slice(0, 160),
      role: params.role,
      assignedBy: params.actor.email,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      actorUid: params.actor.uid,
      actorEmail: params.actor.email,
      actorRole: params.actor.role,
      action: 'staff_role_assigned',
      targetCollection: 'user_roles',
      targetId: params.targetUid,
      summary: `Assigned role ${params.role} to ${params.targetEmail}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `user_roles/${params.targetUid}`);
  }
}

export async function adminRemoveStaffRole(
  targetUid: string,
  actor: { uid: string; email: string; role: StaffRole }
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'user_roles', targetUid));
    await writeAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'staff_role_removed',
      targetCollection: 'user_roles',
      targetId: targetUid,
      summary: `Revoked staff role for UID ${targetUid}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `user_roles/${targetUid}`);
  }
}

export async function adminReplySupportTicket(params: {
  ticket: SupportTicket;
  status: TicketStatus;
  adminReply: string;
  actor: { uid: string; email: string; role: StaffRole };
}): Promise<void> {
  try {
    await updateDoc(doc(db, 'support_tickets', params.ticket.id), {
      status: params.status,
      adminReply: params.adminReply.trim().slice(0, 2000),
      updatedAt: serverTimestamp(),
    });
    await createNotification({
      userId: params.ticket.userId,
      type: 'support_reply',
      title: `সাপোর্ট টিকেটের উত্তর এসেছে`,
      message: `বিষয় "${params.ticket.subject}" — স্ট্যাটাস: ${params.status}। ড্যাশবোর্ডে উত্তর দেখুন।`,
    });
    await writeAuditLog({
      actorUid: params.actor.uid,
      actorEmail: params.actor.email,
      actorRole: params.actor.role,
      action: 'support_ticket_updated',
      targetCollection: 'support_tickets',
      targetId: params.ticket.id,
      summary: `Updated ticket ${params.ticket.id} to ${params.status}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `support_tickets/${params.ticket.id}`);
  }
}

export async function adminUpdateReportStatus(
  reportId: string,
  status: 'reviewed' | 'dismissed',
  actor: { uid: string; email: string; role: StaffRole }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'profile_reports', reportId), { status });
    await writeAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'report_updated',
      targetCollection: 'profile_reports',
      targetId: reportId,
      summary: `Marked report ${reportId} as ${status}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `profile_reports/${reportId}`);
  }
}

/**
 * Strictly Admin-triggered platform initialization: writes default settings,
 * recharge packages, and subscription plans into Firestore so all live pricing
 * and security-rule checks reference real persisted documents.
 */
export async function adminInitializeCatalogAndDefaults(actor: {
  uid: string;
  email: string;
  role: StaffRole;
}): Promise<void> {
  const batch = writeBatch(db);
  batch.set(doc(db, 'website_settings', 'global'), {
    ...DEFAULT_SETTINGS,
    updatedAt: serverTimestamp(),
  });
  for (const pkg of DEFAULT_RECHARGE_PACKAGES) {
    const { id, ...rest } = pkg;
    batch.set(doc(db, 'recharge_packages', id), rest);
  }
  for (const plan of DEFAULT_SUBSCRIPTION_PLANS) {
    const { id, ...rest } = plan;
    batch.set(doc(db, 'subscription_plans', id), rest);
  }
  try {
    await batch.commit();
    await writeAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'platform_catalog_initialized',
      targetCollection: 'website_settings',
      targetId: 'global',
      summary: 'Initialized default settings, 5 recharge packages, and 5 subscription plans',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'website_settings/global');
  }
}

export async function deleteOwnAccountData(uid: string): Promise<void> {
  try {
    const myProfiles = await fetchMyProfiles(uid);
    for (const p of myProfiles) {
      try {
        await deleteDoc(doc(db, 'profiles', p.id, 'private', 'details'));
      } catch {
        // Ignore if missing
      }
      await deleteDoc(doc(db, 'profiles', p.id));
    }
    await deleteDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }
}
