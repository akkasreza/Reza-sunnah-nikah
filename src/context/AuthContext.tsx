import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';
import { recordLoginHistory } from '../services/adminManagementApi';
import {
  ensureUserAccountAndWallet,
  fetchMyProfiles,
  fetchRechargePackages,
  fetchSubscriptionPlans,
  fetchUserFavourites,
  fetchUserNotifications,
  fetchUserStaffRole,
  fetchUserSubscriptions,
  fetchUserUnlocks,
  fetchUserWallet,
  fetchWebsiteSettings,
} from '../services/db';
import {
  DEFAULT_RECHARGE_PACKAGES,
  DEFAULT_SETTINGS,
  DEFAULT_SUBSCRIPTION_PLANS,
} from '../constants/bangladesh';
import type {
  BiodataProfile,
  NotificationItem,
  ProfileFavourite,
  ProfileUnlock,
  RechargePackage,
  StaffRole,
  SubscriptionPlan,
  UserAccount,
  UserSubscription,
  Wallet,
  WebsiteSettings,
} from '../types';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  account: UserAccount | null;
  wallet: Wallet | null;
  staffRole: StaffRole | null;
  myProfiles: BiodataProfile[];
  favourites: ProfileFavourite[];
  unlocks: ProfileUnlock[];
  subscriptions: UserSubscription[];
  activeSubscription: UserSubscription | null;
  notifications: NotificationItem[];
  unreadCount: number;
  settings: WebsiteSettings;
  rechargePackages: RechargePackage[];
  subscriptionPlans: SubscriptionPlan[];
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshUserData: () => Promise<void>;
  refreshPlatformConfig: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [account, setAccount] = useState<UserAccount | null>(null);
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [staffRole, setStaffRole] = useState<StaffRole | null>(null);
  const [myProfiles, setMyProfiles] = useState<BiodataProfile[]>([]);
  const [favourites, setFavourites] = useState<ProfileFavourite[]>([]);
  const [unlocks, setUnlocks] = useState<ProfileUnlock[]>([]);
  const [subscriptions, setSubscriptions] = useState<UserSubscription[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [settings, setSettings] = useState<WebsiteSettings>(DEFAULT_SETTINGS);
  const [rechargePackages, setRechargePackages] = useState<RechargePackage[]>(
    DEFAULT_RECHARGE_PACKAGES
  );
  const [subscriptionPlans, setSubscriptionPlans] = useState<SubscriptionPlan[]>(
    DEFAULT_SUBSCRIPTION_PLANS
  );
  const [authError, setAuthError] = useState<string | null>(null);

  const refreshPlatformConfig = useCallback(async () => {
    const [cfg, pkgs, plans] = await Promise.all([
      fetchWebsiteSettings(),
      fetchRechargePackages(false),
      fetchSubscriptionPlans(false),
    ]);
    setSettings(cfg);
    setRechargePackages(pkgs);
    setSubscriptionPlans(plans);
  }, []);

  const loadUserWorkspace = useCallback(async (firebaseUser: User) => {
    const { account: acc, wallet: wal } = await ensureUserAccountAndWallet({
      uid: firebaseUser.uid,
      email: firebaseUser.email || '',
      displayName: firebaseUser.displayName || 'Member',
    });
    setAccount(acc);
    setWallet(wal);

    const [role, mine, favs, unlks, subs, notifs, freshWallet] = await Promise.all([
      fetchUserStaffRole(firebaseUser.uid, firebaseUser.email, firebaseUser.emailVerified),
      fetchMyProfiles(firebaseUser.uid),
      fetchUserFavourites(firebaseUser.uid),
      fetchUserUnlocks(firebaseUser.uid),
      fetchUserSubscriptions(firebaseUser.uid),
      fetchUserNotifications(firebaseUser.uid),
      fetchUserWallet(firebaseUser.uid),
    ]);

    setStaffRole(role);
    setMyProfiles(mine);
    setFavourites(favs);
    setUnlocks(unlks);
    setSubscriptions(subs);
    setNotifications(notifs);
    if (freshWallet) setWallet(freshWallet);
  }, []);

  const refreshUserData = useCallback(async () => {
    if (!auth.currentUser) return;
    await loadUserWorkspace(auth.currentUser);
  }, [loadUserWorkspace]);

  useEffect(() => {
    refreshPlatformConfig();
  }, [refreshPlatformConfig]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        try {
          void recordLoginHistory();
          await loadUserWorkspace(firebaseUser);
        } catch (err) {
          console.error('Failed loading user workspace:', err);
        }
      } else {
        setAccount(null);
        setWallet(null);
        setStaffRole(null);
        setMyProfiles([]);
        setFavourites([]);
        setUnlocks([]);
        setSubscriptions([]);
        setNotifications([]);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [loadUserWorkspace]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err: any) {
      const msg =
        err?.code === 'auth/popup-closed-by-user'
          ? 'লগইন পপআপ বন্ধ করা হয়েছে। পুনরায় চেষ্টা করুন।'
          : 'গুগল লগইনে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।';
      setAuthError(msg);
      throw new Error(msg);
    }
  }, []);

  const signOut = useCallback(async () => {
    await firebaseSignOut(auth);
  }, []);

  const nowMs = Date.now();
  const activeSubscription =
    subscriptions.find((s) => {
      if (s.status !== 'active') return false;
      const exp = s.expiresAt?.toMillis ? s.expiresAt.toMillis() : 0;
      return exp > nowMs && s.unlocksUsed < s.unlocksTotal;
    }) || null;

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        account,
        wallet,
        staffRole,
        myProfiles,
        favourites,
        unlocks,
        subscriptions,
        activeSubscription,
        notifications,
        unreadCount,
        settings,
        rechargePackages,
        subscriptionPlans,
        authError,
        signInWithGoogle,
        signOut,
        refreshUserData,
        refreshPlatformConfig,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
