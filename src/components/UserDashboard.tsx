import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  CreditCard,
  Crown,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  Heart,
  History,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  Shield,
  Trash2,
  Unlock,
  User as UserIcon,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  activateSubscriptionWithWallet,
  deleteOwnAccountData,
  fetchUserPayments,
  fetchUserTransactions,
  markNotificationRead,
  setOwnProfileVisibility,
  submitManualPayment,
  updateUserAccount,
} from '../services/db';
import type {
  AccountType,
  BiodataProfile,
  Gender,
  PaymentMethod,
  PaymentRecord,
  RechargePackage,
  SubscriptionPlan,
  WalletTransaction,
} from '../types';

export type DashboardTab =
  | 'overview'
  | 'profile'
  | 'biodata'
  | 'favourites'
  | 'unlocked'
  | 'views'
  | 'wallet'
  | 'recharge'
  | 'membership'
  | 'transactions'
  | 'notifications'
  | 'privacy'
  | 'security'
  | 'delete';

interface UserDashboardProps {
  initialTab?: DashboardTab;
  allApprovedProfiles: BiodataProfile[];
  onOpenAuth: () => void;
  onOpenProfile: (profile: BiodataProfile) => void;
  onEditBiodata: (profile: BiodataProfile | null) => void;
  onGoSubmit: () => void;
}

export const UserDashboard: React.FC<UserDashboardProps> = ({
  initialTab = 'overview',
  allApprovedProfiles,
  onOpenAuth,
  onOpenProfile,
  onEditBiodata,
  onGoSubmit,
}) => {
  const {
    user,
    account,
    wallet,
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
    refreshUserData,
    signOut,
  } = useAuth();

  const [tab, setTab] = useState<DashboardTab>(initialTab);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  // Profile edit fields
  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [gender, setGender] = useState<Gender>('male');
  const [accountType, setAccountType] = useState<AccountType>('self');
  const [privacyHide, setPrivacyHide] = useState(false);

  // Wallet recharge fields
  const [selectedPkg, setSelectedPkg] = useState<RechargePackage | null>(null);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('bkash');
  const [senderNumber, setSenderNumber] = useState('');
  const [txIdInput, setTxIdInput] = useState('');

  // Delete confirmation
  const [deleteConfirmText, setDeleteConfirmText] = useState('');

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (account) {
      setFullName(account.fullName);
      setMobile(account.mobile);
      setGender(account.gender);
      setAccountType(account.accountType);
      setPrivacyHide(account.privacyHideProfile);
    }
  }, [account]);

  useEffect(() => {
    if (!selectedPkg && rechargePackages.length > 0) {
      setSelectedPkg(rechargePackages[0]);
    }
  }, [rechargePackages, selectedPkg]);

  useEffect(() => {
    if (!user) return;
    Promise.all([fetchUserTransactions(user.uid), fetchUserPayments(user.uid)]).then(
      ([txs, pays]) => {
        setTransactions(txs);
        setPayments(pays);
      }
    );
  }, [user, tab]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-white rounded-2xl border border-slate-200 p-10">
          <Lock className="w-10 h-10 text-[#174DAA] mx-auto mb-3" />
          <h1 className="text-xl font-bold text-[#102B59]">ড্যাশবোর্ডে প্রবেশ করতে লগইন করুন</h1>
          <button
            type="button"
            onClick={onOpenAuth}
            className="mt-5 px-6 py-2.5 rounded-xl bg-[#174DAA] text-white text-sm font-semibold hover:bg-[#123B78]"
          >
            লগইন / রেজিস্ট্রেশন
          </button>
        </div>
      </div>
    );
  }

  const totalViews = myProfiles.reduce((s, p) => s + (p.viewsCount || 0), 0);
  const favProfiles = allApprovedProfiles.filter((p) =>
    favourites.some((f) => f.profileId === p.id)
  );
  const unlockedProfilesList = unlocks.map((u) => ({
    unlock: u,
    profile: allApprovedProfiles.find((p) => p.id === u.profileId) || null,
  }));

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      await updateUserAccount(user.uid, {
        fullName,
        mobile,
        gender,
        accountType,
        privacyHideProfile: privacyHide,
      });
      await refreshUserData();
      setFeedback({ type: 'ok', msg: 'অ্যাকাউন্ট তথ্য সফলভাবে আপডেট হয়েছে।' });
    } catch (err: any) {
      setFeedback({ type: 'err', msg: err?.message || 'আপডেট ব্যর্থ হয়েছে।' });
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitRecharge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPkg) return;
    if (payMethod === 'gateway' && !settings.gatewayConfigured) {
      setFeedback({
        type: 'err',
        msg: 'অনলাইন পেমেন্ট গেটওয়ে (SSLCommerz/bKash API) বর্তমানে কনফিগারেশন অপেক্ষায় রয়েছে। অনুগ্রহ করে ম্যানুয়াল bKash/Nagad/Rocket নির্বাচন করুন।',
      });
      return;
    }
    if (senderNumber.trim().length < 6) {
      setFeedback({ type: 'err', msg: 'যে নম্বর থেকে টাকা পাঠিয়েছেন সেই নম্বরটি দিন।' });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      await submitManualPayment({
        uid: user.uid,
        userEmail: user.email || '',
        purpose: 'wallet_recharge',
        packageId: selectedPkg.id,
        packageName: `${selectedPkg.name} (${selectedPkg.nameBn})`,
        amountBdt: selectedPkg.priceBdt,
        creditsAmount: selectedPkg.credits + selectedPkg.bonusCredits,
        method: payMethod,
        senderNumber: senderNumber.trim(),
        transactionId: txIdInput.trim(),
      });
      setSenderNumber('');
      setTxIdInput('');
      const [pays] = await Promise.all([fetchUserPayments(user.uid), refreshUserData()]);
      setPayments(pays);
      setFeedback({
        type: 'ok',
        msg: 'আপনার পেমেন্ট তথ্য সফলভাবে জমা হয়েছে (Pending Verification)। অ্যাডমিন যাচাই করলে ক্রেডিট ওয়ালেটে যুক্ত হবে।',
      });
    } catch (err: any) {
      setFeedback({ type: 'err', msg: err?.message || 'পেমেন্ট জমা দেওয়া যায়নি।' });
    } finally {
      setBusy(false);
    }
  };

  const handleActivatePlan = async (plan: SubscriptionPlan) => {
    setBusy(true);
    setFeedback(null);
    try {
      await activateSubscriptionWithWallet({ uid: user.uid, plan });
      await refreshUserData();
      const txs = await fetchUserTransactions(user.uid);
      setTransactions(txs);
      setFeedback({
        type: 'ok',
        msg: `${plan.nameBn} (${plan.code}) সফলভাবে সক্রিয় হয়েছে! আপনার অবশিষ্ট ওয়ালেট ব্যালেন্স অক্ষুণ্ণ রয়েছে।`,
      });
    } catch (err: any) {
      setFeedback({ type: 'err', msg: err?.message || 'মেম্বারশিপ চালু করা যায়নি।' });
    } finally {
      setBusy(false);
    }
  };

  const handleToggleProfileHide = async (profile: BiodataProfile) => {
    setBusy(true);
    setFeedback(null);
    try {
      const nextHide = profile.status !== 'hidden';
      await setOwnProfileVisibility(profile.id, nextHide);
      await refreshUserData();
      setFeedback({
        type: 'ok',
        msg: nextHide
          ? `প্রোফাইল ${profile.profileCode} লুকানো (Hidden) হয়েছে।`
          : `প্রোফাইল ${profile.profileCode} পুনরায় অ্যাডমিন অনুমোদনের জন্য পাঠানো হয়েছে।`,
      });
    } catch (err: any) {
      setFeedback({ type: 'err', msg: err?.message || 'স্ট্যাটাস পরিবর্তন করা যায়নি।' });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText.trim() !== 'DELETE') {
      setFeedback({ type: 'err', msg: 'নিশ্চিত করতে বক্সে বড় হাতের অক্ষরে DELETE লিখুন।' });
      return;
    }
    setBusy(true);
    try {
      await deleteOwnAccountData(user.uid);
      await signOut();
    } catch (err: any) {
      setFeedback({ type: 'err', msg: err?.message || 'অ্যাকাউন্ট মুছে ফেলা যায়নি।' });
      setBusy(false);
    }
  };

  const menuItems: { id: DashboardTab; label: string; icon: any; badge?: number }[] = [
    { id: 'overview', label: 'আমার ড্যাশবোর্ড', icon: LayoutDashboard },
    { id: 'profile', label: 'আমার প্রোফাইল', icon: UserIcon },
    { id: 'biodata', label: 'আমার বায়োডাটা', icon: FileText },
    { id: 'favourites', label: 'ফেভারিট প্রোফাইল', icon: Heart, badge: favourites.length },
    { id: 'unlocked', label: 'আনলককৃত প্রোফাইল', icon: Unlock, badge: unlocks.length },
    { id: 'views', label: 'প্রোফাইল ভিউস', icon: Eye },
    { id: 'wallet', label: 'আমার ওয়ালেট', icon: Wallet },
    { id: 'recharge', label: 'ওয়ালেট রিচার্জ', icon: CreditCard },
    { id: 'membership', label: 'মেম্বারশিপ প্ল্যান', icon: Crown },
    { id: 'transactions', label: 'লেনদেন ইতিহাস', icon: History },
    { id: 'notifications', label: 'নোটিফিকেশন', icon: Bell, badge: unreadCount },
    { id: 'privacy', label: 'প্রাইভেসি সেটিংস', icon: Shield },
    { id: 'security', label: 'পাসওয়ার্ড ও নিরাপত্তা', icon: KeyRound },
    { id: 'delete', label: 'অ্যাকাউন্ট মুছুন', icon: Trash2 },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 lg:pb-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Sidebar Menu (15 actions including Edit Biodata & Logout) */}
        <aside className="lg:col-span-3 bg-white rounded-2xl border border-slate-200 p-4">
          <div className="pb-4 mb-3 border-b border-slate-100">
            <p className="text-sm font-bold text-[#102B59] truncate">
              {account?.fullName || user.displayName}
            </p>
            <p className="text-xs text-slate-500 truncate">{user.email}</p>
            <div className="mt-3 flex items-center justify-between text-xs bg-[#F4F6FA] px-3 py-2 rounded-lg">
              <span className="text-slate-600">ওয়ালেট ব্যালেন্স</span>
              <span className="font-mono font-bold tabular-nums text-[#174DAA]">
                {wallet?.balance ?? 0} ক্রেডিট
              </span>
            </div>
          </div>

          <nav className="space-y-0.5">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setFeedback(null);
                    setTab(item.id);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                    active
                      ? 'bg-[#174DAA] text-white font-semibold'
                      : 'text-slate-600 hover:bg-[#F4F6FA] hover:text-[#102B59]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5 truncate">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        active ? 'text-[#FFC928]' : 'text-[#174DAA]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => onEditBiodata(myProfiles[0] || null)}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 hover:bg-[#F4F6FA] hover:text-[#102B59]"
            >
              <Edit3 className="w-4 h-4 shrink-0" />
              <span>বায়োডাটা এডিট করুন</span>
            </button>

            <button
              type="button"
              onClick={signOut}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-red-600 hover:bg-red-50 mt-2"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>লগআউট করুন</span>
            </button>
          </nav>
        </aside>

        {/* Main Viewport */}
        <main className="lg:col-span-9 space-y-6">
          {feedback && (
            <div
              className={`p-4 rounded-xl border text-xs flex items-start gap-2.5 ${
                feedback.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              {feedback.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{feedback.msg}</span>
            </div>
          )}

          {/* TAB: OVERVIEW */}
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                  label="বর্তমান ওয়ালেট"
                  value={`${wallet?.balance ?? 0}`}
                  sub="ক্রেডিট ব্যালেন্স"
                />
                <StatCard
                  label="আনলককৃত প্রোফাইল"
                  value={`${unlocks.length}`}
                  sub="স্থায়ী সংরক্ষিত"
                />
                <StatCard
                  label="আমার বায়োডাটা ভিউ"
                  value={`${totalViews}`}
                  sub="মোট দর্শন"
                />
                <StatCard
                  label="সক্রিয় মেম্বারশিপ"
                  value={activeSubscription ? activeSubscription.planCode : 'FREE'}
                  sub={
                    activeSubscription
                      ? `বাকি ${activeSubscription.unlocksTotal - activeSubscription.unlocksUsed} আনলক`
                      : 'কোনো পেইড প্ল্যান নেই'
                  }
                />
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-bold text-[#102B59]">দ্রুত কার্যক্রম</h2>
                  <p className="text-xs text-slate-500 mt-1">
                    নতুন বায়োডাটা জমা দিন, ওয়ালেট রিচার্জ করুন বা আনলককৃত যোগাযোগ দেখুন।
                  </p>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={onGoSubmit}
                    className="px-4 py-2 rounded-xl bg-[#174DAA] text-white text-xs font-semibold hover:bg-[#123B78]"
                  >
                    {myProfiles.length > 0 ? 'নতুন বায়োডাটা জমা' : 'বায়োডাটা তৈরি করুন'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('recharge')}
                    className="px-4 py-2 rounded-xl bg-[#FFC928] text-[#102B59] text-xs font-bold hover:bg-[#FFD43B]"
                  >
                    ওয়ালেট রিচার্জ করুন
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB: MY PROFILE */}
          {tab === 'profile' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6">
              <h2 className="text-lg font-bold text-[#102B59] mb-4">আমার অ্যাকাউন্ট তথ্য</h2>
              <form onSubmit={handleSaveProfile} className="space-y-4 max-w-xl">
                <div>
                  <label className="block text-xs font-semibold text-[#102B59] mb-1">পূর্ণ নাম</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#102B59] mb-1">মোবাইল নম্বর</label>
                  <input
                    type="tel"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-mono"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#102B59] mb-1">লিঙ্গ</label>
                    <select
                      value={gender}
                      onChange={(e) => setGender(e.target.value as Gender)}
                      className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm bg-white"
                    >
                      <option value="male">পুরুষ</option>
                      <option value="female">নারী</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#102B59] mb-1">
                      অ্যাকাউন্টের ধরন
                    </label>
                    <select
                      value={accountType}
                      onChange={(e) => setAccountType(e.target.value as AccountType)}
                      className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm bg-white"
                    >
                      <option value="self">নিজের জন্য</option>
                      <option value="guardian">অভিভাবক হিসেবে</option>
                    </select>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-5 py-2.5 rounded-xl bg-[#174DAA] text-white text-xs font-semibold hover:bg-[#123B78] disabled:opacity-60"
                >
                  {busy ? 'সংরক্ষণ হচ্ছে...' : 'পরিবর্তন সংরক্ষণ করুন'}
                </button>
              </form>
            </div>
          )}

          {/* TAB: MY BIODATA */}
          {tab === 'biodata' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6">
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-lg font-bold text-[#102B59]">আমার জমাকৃত বায়োডাটা</h2>
                <button
                  type="button"
                  onClick={onGoSubmit}
                  className="px-4 py-2 rounded-xl bg-[#174DAA] text-white text-xs font-semibold hover:bg-[#123B78]"
                >
                  + নতুন বায়োডাটা
                </button>
              </div>
              {myProfiles.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-500">
                  আপনি এখনও কোনো বায়োডাটা জমা দেননি।
                </div>
              ) : (
                <div className="space-y-4">
                  {myProfiles.map((p) => (
                    <div
                      key={p.id}
                      className="p-5 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono font-bold text-[#174DAA]">{p.profileCode}</span>
                          <span>·</span>
                          <span className="font-semibold text-[#102B59]">
                            স্ট্যাটাস:{' '}
                            {p.status === 'approved'
                              ? 'অনুমোদিত (Public)'
                              : p.status === 'pending'
                                ? 'অপেক্ষমাণ (Pending Approval)'
                                : p.status === 'rejected'
                                  ? 'সংশোধন প্রয়োজন (Rejected)'
                                  : 'লুকানো (Hidden)'}
                          </span>
                          {p.isVerified && (
                            <>
                              <span>·</span>
                              <span className="text-emerald-700 font-semibold">যাচাইকৃত</span>
                            </>
                          )}
                        </div>
                        <h3 className="text-base font-bold text-[#102B59] mt-1">
                          {p.displayName} ({p.age} বছর, {p.district})
                        </h3>
                        {p.rejectionReason && (
                          <p className="mt-1 text-xs text-red-600">
                            অ্যাডমিন নোট: {p.rejectionReason}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onOpenProfile(p)}
                          className="px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-[#102B59] hover:bg-slate-50"
                        >
                          দেখুন
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditBiodata(p)}
                          className="px-3.5 py-2 rounded-lg bg-[#174DAA] text-white text-xs font-semibold hover:bg-[#123B78]"
                        >
                          এডিট
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleToggleProfileHide(p)}
                          className="px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1"
                        >
                          {p.status === 'hidden' ? (
                            <>
                              <Eye className="w-3.5 h-3.5" />
                              <span>পুনরায় প্রকাশ</span>
                            </>
                          ) : (
                            <>
                              <EyeOff className="w-3.5 h-3.5" />
                              <span>লুকিয়ে রাখুন</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB: FAVOURITES */}
          {tab === 'favourites' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6">
              <h2 className="text-lg font-bold text-[#102B59] mb-4">ফেভারিট প্রোফাইলসমূহ</h2>
              {favProfiles.length === 0 ? (
                <p className="text-sm text-slate-500 py-8 text-center">
                  কোনো ফেভারিট প্রোফাইল সংরক্ষিত নেই।
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {favProfiles.map((p) => (
                    <div
                      key={p.id}
                      className="py-3.5 flex items-center justify-between gap-4"
                    >
                      <div>
                        <span className="font-mono text-xs text-[#174DAA] font-bold">
                          {p.profileCode}
                        </span>
                        <h3 className="text-sm font-bold text-[#102B59]">{p.displayName}</h3>
                        <p className="text-xs text-slate-500">
                          {p.age} বছর · {p.district} · {p.profession}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenProfile(p)}
                        className="px-4 py-2 rounded-lg bg-[#174DAA] text-white text-xs font-semibold"
                      >
                        বিস্তারিত দেখুন
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB: UNLOCKED PROFILES */}
          {tab === 'unlocked' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6">
              <h2 className="text-lg font-bold text-[#102B59] mb-2">আনলককৃত প্রোফাইল তালিকা</h2>
              <p className="text-xs text-slate-500 mb-5">
                এখানে সংরক্ষিত প্রোফাইলগুলো পুনরায় দেখতে কোনো অতিরিক্ত ক্রেডিট কাটা হবে না।
              </p>
              {unlockedProfilesList.length === 0 ? (
                <p className="text-sm text-slate-500 py-8 text-center">
                  আপনি এখনও কোনো প্রোফাইল আনলক করেননি।
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {unlockedProfilesList.map(({ unlock, profile }) => (
                    <div
                      key={unlock.id}
                      className="py-3.5 flex items-center justify-between gap-4"
                    >
                      <div>
                        <div className="text-xs text-slate-500 font-mono">
                          {unlock.profileCode} · লেভেল: {unlock.unlockLevel} ·{' '}
                          {unlock.usedSubscription
                            ? 'সাবস্ক্রিপশন কোটা'
                            : `${unlock.creditsSpent} ক্রেডিট`}
                        </div>
                        <h3 className="text-sm font-bold text-[#102B59] mt-0.5">
                          {profile ? `${profile.displayName} (${profile.district})` : unlock.profileCode}
                        </h3>
                      </div>
                      {profile && (
                        <button
                          type="button"
                          onClick={() => onOpenProfile(profile)}
                          className="px-4 py-2 rounded-lg bg-[#174DAA] text-white text-xs font-semibold"
                        >
                          অভিভাবক তথ্য দেখুন
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB: PROFILE VIEWS */}
          {tab === 'views' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6">
              <h2 className="text-lg font-bold text-[#102B59] mb-4">প্রোফাইল ভিউস বিশ্লেষণ</h2>
              {myProfiles.length === 0 ? (
                <p className="text-sm text-slate-500 py-8 text-center">
                  কোনো বায়োডাটা পাওয়া যায়নি।
                </p>
              ) : (
                <div className="space-y-3">
                  {myProfiles.map((p) => (
                    <div
                      key={p.id}
                      className="p-4 rounded-xl bg-[#F4F6FA] flex items-center justify-between"
                    >
                      <div>
                        <span className="font-mono text-xs text-[#174DAA] font-bold">
                          {p.profileCode}
                        </span>
                        <p className="text-sm font-bold text-[#102B59]">{p.displayName}</p>
                      </div>
                      <div className="text-right">
                        <span className="text-2xl font-mono font-bold tabular-nums text-[#102B59]">
                          {p.viewsCount}
                        </span>
                        <span className="block text-[11px] text-slate-500">মোট ভিউ</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB: MY WALLET */}
          {tab === 'wallet' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <StatCard
                  label="বর্তমান ব্যালেন্স"
                  value={`${wallet?.balance ?? 0}`}
                  sub="ব্যবহারযোগ্য ক্রেডিট"
                />
                <StatCard
                  label="মোট রিচার্জ"
                  value={`${wallet?.totalRecharged ?? 0}`}
                  sub="অনুমোদিত ক্রেডিট"
                />
                <StatCard
                  label="মোট ব্যয়"
                  value={`${wallet?.totalSpent ?? 0}`}
                  sub="আনলক ও মেম্বারশিপ"
                />
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-bold text-[#102B59]">ক্রেডিট খরচ নীতিমালা</h3>
                  <p className="text-xs text-slate-600 mt-1 font-mono tabular-nums">
                    বিস্তারিত আনলক: {settings.detailedUnlockCredits} ক্রেডিট · সম্পূর্ণ বায়োডাটা:{' '}
                    {settings.completeUnlockCredits} ক্রেডিট · পিডিএফ: {settings.pdfDownloadCredits}{' '}
                    ক্রেডিট
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('recharge')}
                  className="px-5 py-2.5 rounded-xl bg-[#FFC928] text-[#102B59] text-xs font-bold hover:bg-[#FFD43B] whitespace-nowrap"
                >
                  ওয়ালেট রিচার্জ করুন
                </button>
              </div>
            </div>
          )}

          {/* TAB: RECHARGE WALLET */}
          {tab === 'recharge' && (
            <div className="space-y-6">
              <div className="bg-white rounded-2xl border border-slate-200 p-6">
                <h2 className="text-lg font-bold text-[#102B59] mb-1">ওয়ালেট রিচার্জ করুন</h2>
                <p className="text-xs text-slate-600 mb-5">
                  প্যাকেজ নির্বাচন করে bKash, Nagad বা Rocket-এ সেন্ড মানি করুন এবং সঠিক
                  Transaction ID জমা দিন। একই Transaction ID দ্বিতীয়বার ব্যবহার করা যাবে না।
                </p>

                {/* 5 Recharge Packages */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-6">
                  {rechargePackages.map((pkg) => {
                    const active = selectedPkg?.id === pkg.id;
                    return (
                      <button
                        key={pkg.id}
                        type="button"
                        onClick={() => setSelectedPkg(pkg)}
                        className={`p-3.5 rounded-xl border text-left transition-all ${
                          active
                            ? 'bg-[#102B59] text-white border-[#102B59]'
                            : 'bg-[#F4F6FA] text-[#102B59] border-slate-200 hover:border-[#174DAA]'
                        }`}
                      >
                        <div className="text-xs font-bold">{pkg.name}</div>
                        <div className="text-xl font-mono font-bold tabular-nums mt-1">
                          ৳{pkg.priceBdt}
                        </div>
                        <div
                          className={`text-[11px] mt-1 font-mono tabular-nums ${
                            active ? 'text-[#FFC928]' : 'text-[#174DAA]'
                          }`}
                        >
                          {pkg.credits + pkg.bonusCredits} ক্রেডিট
                          {pkg.bonusCredits > 0 ? ` (+${pkg.bonusCredits} বোনাস)` : ''}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Payment Method Selection */}
                <form onSubmit={handleSubmitRecharge} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#102B59] mb-2">
                      পেমেন্ট মাধ্যম নির্বাচন করুন
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {(
                        [
                          { id: 'bkash', label: 'bKash (ম্যানুয়াল)' },
                          { id: 'nagad', label: 'Nagad (ম্যানুয়াল)' },
                          { id: 'rocket', label: 'Rocket (ম্যানুয়াল)' },
                          {
                            id: 'gateway',
                            label: settings.gatewayConfigured
                              ? 'অনলাইন গেটওয়ে'
                              : 'অনলাইন গেটওয়ে (Config Required)',
                          },
                        ] as { id: PaymentMethod; label: string }[]
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setPayMethod(m.id)}
                          className={`py-2.5 px-3 rounded-xl border text-xs font-semibold ${
                            payMethod === m.id
                              ? 'bg-[#174DAA] text-white border-[#174DAA]'
                              : 'bg-white text-slate-700 border-slate-300'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {payMethod === 'gateway' && !settings.gatewayConfigured ? (
                    <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1.5">
                      <p className="font-bold">
                        অনলাইন পেমেন্ট গেটওয়ে — Configuration Required
                      </p>
                      <p>
                        স্বয়ংক্রিয় SSLCommerz / bKash Tokenized Checkout API credentials এখনও
                        সার্ভার এনভায়রনমেন্টে (`.env`) যুক্ত করা হয়নি। নিরাপত্তা নীতিমালার কারণে
                        কোনো ভুয়া পেমেন্ট সফল দেখানো হয় না। অনুগ্রহ করে bKash, Nagad বা Rocket
                        ম্যানুয়াল যাচাই পদ্ধতি ব্যবহার করুন।
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="p-4 rounded-xl bg-[#F4F6FA] border border-slate-200 text-xs space-y-1">
                        <p className="font-bold text-[#102B59]">
                          নির্ধারিত পেমেন্ট নম্বর ({payMethod.toUpperCase()}):
                        </p>
                        <p className="font-mono text-sm font-bold text-[#174DAA]">
                          {payMethod === 'bkash'
                            ? settings.bkashNumber
                            : payMethod === 'nagad'
                              ? settings.nagadNumber
                              : settings.rocketNumber}
                        </p>
                        {selectedPkg && (
                          <p className="text-slate-600">
                            প্রদেয় পরিমাণ: <strong className="font-mono">৳{selectedPkg.priceBdt}</strong>{' '}
                            → পাবেন{' '}
                            <strong className="font-mono">
                              {selectedPkg.credits + selectedPkg.bonusCredits} ক্রেডিট
                            </strong>
                          </p>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-[#102B59] mb-1">
                            আপনার সেন্ডার নম্বর *
                          </label>
                          <input
                            type="tel"
                            required
                            value={senderNumber}
                            onChange={(e) => setSenderNumber(e.target.value)}
                            placeholder="017XXXXXXXX"
                            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#102B59] mb-1">
                            Transaction ID (TrxID) *
                          </label>
                          <input
                            type="text"
                            required
                            value={txIdInput}
                            onChange={(e) => setTxIdInput(e.target.value)}
                            placeholder="যেমন: 9K4M7X2P1Q"
                            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-mono uppercase"
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={busy || !selectedPkg}
                        className="px-6 py-3 rounded-xl bg-[#174DAA] text-white text-xs font-bold hover:bg-[#123B78] disabled:opacity-60"
                      >
                        {busy
                          ? 'জমা দেওয়া হচ্ছে...'
                          : 'পেমেন্ট যাচাইয়ের জন্য জমা দিন (Pending Approval)'}
                      </button>
                    </>
                  )}
                </form>
              </div>

              {/* Submitted Payments Table */}
              <div className="bg-white rounded-2xl border border-slate-200 p-6">
                <h3 className="text-base font-bold text-[#102B59] mb-4">
                  জমাকৃত রিচার্জ রিকোয়েস্টসমূহ
                </h3>
                {payments.length === 0 ? (
                  <p className="text-xs text-slate-500">এখনও কোনো পেমেন্ট রিকোয়েস্ট নেই।</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="border-b border-slate-200 text-slate-500">
                        <tr>
                          <th className="py-2 pr-4">প্যাকেজ</th>
                          <th className="py-2 pr-4">মাধ্যম</th>
                          <th className="py-2 pr-4">TrxID</th>
                          <th className="py-2 pr-4 text-right">পরিমাণ</th>
                          <th className="py-2">স্ট্যাটাস</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {payments.map((pay) => (
                          <tr key={pay.id}>
                            <td className="py-2.5 pr-4 font-semibold text-[#102B59]">
                              {pay.packageName}
                            </td>
                            <td className="py-2.5 pr-4 uppercase">{pay.method}</td>
                            <td className="py-2.5 pr-4 font-mono">{pay.transactionId}</td>
                            <td className="py-2.5 pr-4 text-right font-mono tabular-nums">
                              ৳{pay.amountBdt}
                            </td>
                            <td className="py-2.5 font-semibold">
                              {pay.status === 'approved' ? (
                                <span className="text-emerald-700">অনুমোদিত</span>
                              ) : pay.status === 'rejected' ? (
                                <span className="text-red-600">বাতিল ({pay.reviewNote})</span>
                              ) : (
                                <span className="text-amber-700">যাচাই অপেক্ষমাণ</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB: MEMBERSHIP */}
          {tab === 'membership' && (
            <div className="space-y-6">
              <div className="bg-[#102B59] text-white rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-[#FFC928] font-semibold">বর্তমান সাবস্ক্রিপশন</p>
                  <h2 className="text-xl font-bold mt-1">
                    {activeSubscription
                      ? `${activeSubscription.planName} (${activeSubscription.planCode})`
                      : 'ফ্রি মেম্বারশিপ (FREE)'}
                  </h2>
                  <p className="text-xs text-slate-300 mt-1">
                    {activeSubscription
                      ? `ব্যবহৃত আনলক: ${activeSubscription.unlocksUsed}/${activeSubscription.unlocksTotal} · মেয়াদ শেষ: ${new Date(activeSubscription.expiresAt.toMillis()).toLocaleDateString('bn-BD')}`
                      : 'সাবস্ক্রিপশন ও ওয়ালেট সম্পূর্ণ আলাদা — মেয়াদ শেষ হলেও ওয়ালেট ব্যালেন্স কখনো হারায় না।'}
                  </p>
                </div>
                <div className="text-right font-mono">
                  <span className="text-xs text-slate-300 block">পৃথক ওয়ালেট ব্যালেন্স</span>
                  <span className="text-2xl font-bold text-[#FFC928] tabular-nums">
                    {wallet?.balance ?? 0} ক্রেডিট
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {subscriptionPlans.map((plan) => (
                  <div
                    key={plan.code}
                    className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono font-bold text-[#174DAA]">{plan.code}</span>
                        <span className="text-slate-500">{plan.durationDays} দিন</span>
                      </div>
                      <h3 className="text-base font-bold text-[#102B59] mt-1">{plan.nameBn}</h3>
                      <p className="text-2xl font-mono font-bold tabular-nums text-[#102B59] mt-2">
                        ৳{plan.priceBdt}
                      </p>
                      <p className="text-xs text-[#174DAA] font-semibold mt-0.5">
                        {plan.unlockLimit} টি প্রোফাইল আনলক কোটা
                      </p>
                      <ul className="mt-3 space-y-1.5 text-xs text-slate-600">
                        {plan.features.map((f, i) => (
                          <li key={i}>• {f}</li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      disabled={busy || plan.code === 'FREE'}
                      onClick={() => handleActivatePlan(plan)}
                      className="mt-5 w-full py-2.5 rounded-xl bg-[#174DAA] text-white text-xs font-semibold hover:bg-[#123B78] disabled:opacity-50"
                    >
                      {plan.code === 'FREE'
                        ? 'ডিফল্ট ফ্রি প্ল্যান'
                        : `${plan.priceBdt} ক্রেডিটে সক্রিয় করুন`}
                    </button>
                  </div>
                ))}
              </div>

              {subscriptions.length > 0 && (
                <div className="bg-white rounded-2xl border border-slate-200 p-6">
                  <h3 className="text-sm font-bold text-[#102B59] mb-3">সাবস্ক্রিপশন ইতিহাস</h3>
                  <div className="space-y-2 text-xs">
                    {subscriptions.map((s) => (
                      <div
                        key={s.id}
                        className="flex items-center justify-between py-2 border-b border-slate-100 last:border-0"
                      >
                        <span className="font-semibold text-[#102B59]">
                          {s.planName} ({s.planCode})
                        </span>
                        <span className="font-mono tabular-nums text-slate-600">
                          {s.unlocksUsed}/{s.unlocksTotal} ব্যবহৃত · {s.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB: IMMUTABLE TRANSACTION HISTORY */}
          {tab === 'transactions' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6">
              <h2 className="text-lg font-bold text-[#102B59] mb-1">
                ইমমিউটেবল লেনদেন লেজার (Transaction History)
              </h2>
              <p className="text-xs text-slate-500 mb-4">
                ওয়ালেটের প্রতিটি ক্রেডিট ও ডেবিট অপরিবর্তনীয়ভাবে ডেটাবেজে সংরক্ষিত থাকে।
              </p>
              {transactions.length === 0 ? (
                <p className="text-sm text-slate-500 py-8 text-center">কোনো লেনদেন নেই।</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="border-b border-slate-200 text-slate-500">
                      <tr>
                        <th className="py-2 pr-3">ধরন</th>
                        <th className="py-2 pr-3">বিবরণ</th>
                        <th className="py-2 pr-3 text-right">পরিমাণ</th>
                        <th className="py-2 pr-3 text-right">পূর্ববর্তী</th>
                        <th className="py-2 text-right">পরবর্তী</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {transactions.map((tx) => {
                        const isCredit =
                          tx.type === 'recharge' || tx.type === 'admin_credit';
                        return (
                          <tr key={tx.id}>
                            <td className="py-2.5 pr-3 font-mono font-semibold text-[#102B59]">
                              {tx.type}
                            </td>
                            <td className="py-2.5 pr-3 text-slate-600">{tx.description}</td>
                            <td
                              className={`py-2.5 pr-3 text-right font-mono font-bold tabular-nums ${
                                isCredit ? 'text-emerald-700' : 'text-red-600'
                              }`}
                            >
                              {isCredit ? '+' : '-'}
                              {tx.amount}
                            </td>
                            <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-slate-500">
                              {tx.balanceBefore}
                            </td>
                            <td className="py-2.5 text-right font-mono font-semibold tabular-nums text-[#102B59]">
                              {tx.balanceAfter}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB: NOTIFICATIONS */}
          {tab === 'notifications' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6">
              <h2 className="text-lg font-bold text-[#102B59] mb-4">নোটিফিকেশন সেন্টার</h2>
              {notifications.length === 0 ? (
                <p className="text-sm text-slate-500 py-8 text-center">কোনো নোটিফিকেশন নেই।</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`py-3.5 flex items-start justify-between gap-4 ${
                        n.isRead ? 'opacity-70' : ''
                      }`}
                    >
                      <div>
                        <h3 className="text-sm font-bold text-[#102B59]">{n.title}</h3>
                        <p className="text-xs text-slate-600 mt-1">{n.message}</p>
                      </div>
                      {!n.isRead && (
                        <button
                          type="button"
                          onClick={async () => {
                            await markNotificationRead(n.id);
                            await refreshUserData();
                          }}
                          className="text-xs font-semibold text-[#174DAA] hover:underline whitespace-nowrap shrink-0"
                        >
                          পঠিত চিহ্নিত করুন
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB: PRIVACY */}
          {tab === 'privacy' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
              <h2 className="text-lg font-bold text-[#102B59]">প্রাইভেসি ও গোপনীয়তা নিয়ন্ত্রণ</h2>
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <label className="flex items-start gap-3 p-4 rounded-xl border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={privacyHide}
                    onChange={(e) => setPrivacyHide(e.target.checked)}
                    className="mt-1 rounded border-slate-300 text-[#174DAA]"
                  />
                  <div className="text-xs">
                    <strong className="text-[#102B59] block">
                      অ্যাকাউন্ট প্রাইভেসি মোড চালু রাখুন
                    </strong>
                    <span className="text-slate-600">
                      ব্যক্তিগত ফোন নম্বর, পূর্ণ ঠিকানা ও এনআইডি তথ্য সর্বদা আলাদা এনক্রিপ্টেড
                      কালেকশনে সুরক্ষিত থাকে। আপনার বায়োডাটা সম্পূর্ণভাবে লুকাতে "আমার বায়োডাটা"
                      ট্যাব থেকে "লুকিয়ে রাখুন" ব্যবহার করুন।
                    </span>
                  </div>
                </label>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-5 py-2.5 rounded-xl bg-[#174DAA] text-white text-xs font-semibold"
                >
                  প্রাইভেসি সেটিংস সংরক্ষণ করুন
                </button>
              </form>
            </div>
          )}

          {/* TAB: SECURITY / CHANGE PASSWORD */}
          {tab === 'security' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <h2 className="text-lg font-bold text-[#102B59]">পাসওয়ার্ড ও সেশন নিরাপত্তা</h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                আপনার অ্যাকাউন্টটি <strong>{user.email}</strong> ভেরিফাইড Google OAuth 2.0 সেশন
                দ্বারা সুরক্ষিত। পাসওয়ার্ড ও টু-ফ্যাক্টর (2FA) নিরাপত্তা আপনার Google Account
                Security সেন্টার থেকে নিয়ন্ত্রিত হয়।
              </p>
              <div className="p-4 rounded-xl bg-[#F4F6FA] border border-slate-200 text-xs space-y-1.5">
                <p>
                  <strong>ইমেইল যাচাই অবস্থা:</strong>{' '}
                  {user.emailVerified ? 'ভেরিফাইড (Verified)' : 'অপেক্ষমাণ'}
                </p>
                <p className="font-mono text-slate-500">UID: {user.uid}</p>
              </div>
            </div>
          )}

          {/* TAB: DELETE ACCOUNT */}
          {tab === 'delete' && (
            <div className="bg-white rounded-2xl border border-red-200 p-6 space-y-4 max-w-xl">
              <h2 className="text-lg font-bold text-red-700">অ্যাকাউন্ট ও বায়োডাটা স্থায়ীভাবে মুছুন</h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                অ্যাকাউন্ট মুছে ফেললে আপনার জমাকৃত বায়োডাটা ও প্রাইভেট যোগাযোগ তথ্য ডেটাবেজ থেকে
                স্থায়ীভাবে মুছে যাবে। (আর্থিক অডিটের স্বার্থে পূর্বের লেনদেন লেজার সংরক্ষিত থাকবে।)
              </p>
              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">
                  নিশ্চিত করতে লিখুন: <span className="font-mono text-red-600">DELETE</span>
                </label>
                <input
                  type="text"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-red-300 text-sm font-mono"
                />
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={handleDeleteAccount}
                className="px-5 py-2.5 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 disabled:opacity-60"
              >
                স্থায়ীভাবে অ্যাকাউন্ট মুছুন
              </button>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

const StatCard: React.FC<{ label: string; value: string; sub: string }> = ({
  label,
  value,
  sub,
}) => (
  <div className="bg-white rounded-2xl border border-slate-200 p-5">
    <p className="text-xs text-slate-500">{label}</p>
    <p className="text-2xl font-mono font-bold tabular-nums text-[#102B59] mt-1">{value}</p>
    <p className="text-[11px] text-slate-400 mt-1">{sub}</p>
  </div>
);
