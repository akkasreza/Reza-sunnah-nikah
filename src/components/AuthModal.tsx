import React, { useEffect, useState } from 'react';
import { CheckCircle2, Lock, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { updateUserAccount } from '../services/db';
import type { AccountType, Gender } from '../types';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ open, onClose }) => {
  const { user, account, signInWithGoogle, refreshUserData, authError } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [gender, setGender] = useState<Gender>('male');
  const [accountType, setAccountType] = useState<AccountType>('self');
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (account) {
      setFullName(account.fullName || user?.displayName || '');
      setMobile(account.mobile || '');
      setGender(account.gender || 'male');
      setAccountType(account.accountType || 'self');
    }
  }, [account, user]);

  if (!open) return null;

  const needsProfileCompletion = Boolean(user && account && !account.mobile);

  const handleGoogleLogin = async () => {
    setLoading(true);
    setError(null);
    try {
      await signInWithGoogle();
    } catch (e: any) {
      setError(e?.message || 'লগইন ব্যর্থ হয়েছে।');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (fullName.trim().length < 2) {
      setError('অনুগ্রহ করে আপনার পূর্ণ নাম লিখুন।');
      return;
    }
    if (!/^[0-9+\-\s]{10,18}$/.test(mobile.trim())) {
      setError('সঠিক বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await updateUserAccount(user.uid, {
        fullName: fullName.trim(),
        mobile: mobile.trim(),
        gender,
        accountType,
        privacyHideProfile: account?.privacyHideProfile || false,
      });
      await refreshUserData();
      setSavedNotice(true);
      setTimeout(() => {
        setSavedNotice(false);
        onClose();
      }, 900);
    } catch (err: any) {
      setError(err?.message || 'তথ্য সংরক্ষণ করা যায়নি।');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#102B59]/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full overflow-hidden shadow-xl">
        <div className="bg-[#102B59] px-6 py-5 flex items-center justify-between text-white">
          <div>
            <p className="text-xs text-[#FFC928] font-medium">রেজা সুন্নাহ নিকাহ</p>
            <h2 id="auth-modal-title" className="text-lg font-bold mt-0.5">
              {needsProfileCompletion
                ? 'অ্যাকাউন্ট তথ্য সম্পূর্ণ করুন'
                : 'নিরাপদ লগইন ও রেজিস্ট্রেশন'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="p-1.5 rounded-lg text-white/75 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {!user ? (
            <>
              <p className="text-sm text-slate-600 leading-relaxed">
                বায়োডাটা জমা দিতে, ওয়ালেট রিচার্জ করতে, প্রোফাইল আনলক করতে এবং অভিভাবকের
                নিরাপদ যোগাযোগ পেতে আপনার ভেরিফাইড গুগল অ্যাকাউন্ট দিয়ে প্রবেশ করুন।
              </p>

              {(error || authError) && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {error || authError}
                </div>
              )}

              <button
                type="button"
                disabled={loading}
                onClick={handleGoogleLogin}
                className="w-full py-3 px-4 rounded-xl bg-[#174DAA] text-white font-semibold text-sm hover:bg-[#123B78] transition-colors flex items-center justify-center gap-2.5 disabled:opacity-60"
              >
                <ShieldCheck className="w-4 h-4 text-[#FFC928]" />
                <span>{loading ? 'যাচাই করা হচ্ছে...' : 'Google দিয়ে নিরাপদে প্রবেশ করুন'}</span>
              </button>

              <div className="pt-4 border-t border-slate-100 space-y-2 text-xs text-slate-500">
                <div className="flex items-start gap-2">
                  <Lock className="w-3.5 h-3.5 text-[#174DAA] shrink-0 mt-0.5" />
                  <span>
                    ১৮ বছরের কম বয়সীদের প্রোফাইল তৈরি নিষিদ্ধ। প্রতিটি অ্যাকাউন্ট ভেরিফাইড ইমেইল
                    সুরক্ষিত সেশন দ্বারা পরিচালিত হয়।
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">
                  ইমেইল/পাসওয়ার্ড ও মোবাইল ওটিপি লগইন চালু করতে প্রজেক্টের Firebase Authentication
                  কনসোলে Email/Password এবং Phone OTP প্রোভাইডার সক্রিয় করুন।
                </p>
              </div>
            </>
          ) : (
            <form onSubmit={handleSaveOnboarding} className="space-y-4">
              {savedNotice ? (
                <div className="py-8 text-center space-y-2">
                  <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
                  <p className="text-sm font-semibold text-[#102B59]">
                    অ্যাকাউন্ট তথ্য সফলভাবে সংরক্ষিত হয়েছে!
                  </p>
                </div>
              ) : (
                <>
                  <p className="text-xs text-slate-600">
                    স্বাগতম, <span className="font-semibold text-[#102B59]">{user.email}</span>।
                    আপনার প্রাথমিক অ্যাকাউন্ট তথ্য নিশ্চিত করুন।
                  </p>

                  {error && (
                    <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                      {error}
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-[#102B59] mb-1">
                      পূর্ণ নাম *
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="আপনার পূর্ণ নাম"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#174DAA]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#102B59] mb-1">
                      মোবাইল নম্বর *
                    </label>
                    <input
                      type="tel"
                      required
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value)}
                      placeholder="017XXXXXXXX"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-mono focus:outline-none focus:border-[#174DAA]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#102B59] mb-1">
                        লিঙ্গ
                      </label>
                      <select
                        value={gender}
                        onChange={(e) => setGender(e.target.value as Gender)}
                        className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:border-[#174DAA]"
                      >
                        <option value="male">পুরুষ (পাত্র)</option>
                        <option value="female">নারী (পাত্রী)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#102B59] mb-1">
                        অ্যাকাউন্টের ধরন
                      </label>
                      <select
                        value={accountType}
                        onChange={(e) => setAccountType(e.target.value as AccountType)}
                        className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:border-[#174DAA]"
                      >
                        <option value="self">নিজের জন্য</option>
                        <option value="guardian">অভিভাবক হিসেবে</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-[#102B59]"
                    >
                      পরে করব
                    </button>
                    <button
                      type="submit"
                      disabled={loading}
                      className="px-5 py-2.5 rounded-xl bg-[#174DAA] text-white text-sm font-semibold hover:bg-[#123B78] transition-colors disabled:opacity-60"
                    >
                      {loading ? 'সংরক্ষণ হচ্ছে...' : 'সংরক্ষণ করুন'}
                    </button>
                  </div>
                </>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
