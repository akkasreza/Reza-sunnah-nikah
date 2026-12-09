import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  CheckCircle2,
  Download,
  Eye,
  Flag,
  Heart,
  HeartHandshake,
  Lock,
  MessageCircle,
  Phone,
  ShieldCheck,
  Unlock,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { MARITAL_STATUS_LABELS } from '../constants/bangladesh';
import {
  buildWhatsappContactUrl,
  calculatePreferenceMatch,
  exportBiodataToPdf,
} from '../lib/matching';
import {
  fetchUnlockedPrivateDetails,
  incrementProfileViewCount,
  submitProfileReport,
  unlockProfileAtomic,
} from '../services/db';
import { DefaultAvatar } from './DefaultAvatar';
import { submitMarriageProposal } from '../services/adminIntelligenceApi';
import type { BiodataPrivateDetails, BiodataProfile, UnlockLevel } from '../types';

interface ProfileDetailPageProps {
  profile: BiodataProfile;
  viewerProfile: BiodataProfile | null;
  isFavourite: boolean;
  onBack: () => void;
  onOpenAuth: () => void;
  onOpenWalletRecharge: () => void;
  onToggleFavourite: (profile: BiodataProfile) => Promise<void>;
}

export const ProfileDetailPage: React.FC<ProfileDetailPageProps> = ({
  profile,
  viewerProfile,
  isFavourite,
  onBack,
  onOpenAuth,
  onOpenWalletRecharge,
  onToggleFavourite,
}) => {
  const {
    user,
    wallet,
    staffRole,
    unlocks,
    activeSubscription,
    settings,
    refreshUserData,
  } = useAuth();

  const [privateDetails, setPrivateDetails] = useState<BiodataPrivateDetails | null>(null);
  const [loadingPrivate, setLoadingPrivate] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [unlockMessage, setUnlockMessage] = useState<string | null>(null);
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  // Report modal state
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('অসত্য বা বিভ্রান্তিকর তথ্য');
  const [reportDetails, setReportDetails] = useState('');
  const [reportStatus, setReportStatus] = useState<string | null>(null);
  const [proposalOpen, setProposalOpen] = useState(false);
  const [proposalMessage, setProposalMessage] = useState('');
  const [proposalStatus, setProposalStatus] = useState<string | null>(null);
  const [proposalBusy, setProposalBusy] = useState(false);

  const isOwner = Boolean(user && user.uid === profile.userId);
  const isStaffModerator =
    staffRole === 'super_admin' || staffRole === 'admin' || staffRole === 'moderator';
  const existingUnlock = unlocks.find((u) => u.profileId === profile.id) || null;
  const hasPrivateAccess = isOwner || isStaffModerator || Boolean(existingUnlock);

  useEffect(() => {
    if (user && !isOwner && profile.status === 'approved') {
      incrementProfileViewCount(profile.id, profile.viewsCount);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile.id]);

  useEffect(() => {
    let active = true;
    const loadPrivate = async () => {
      if (!user || !hasPrivateAccess) {
        setPrivateDetails(null);
        return;
      }
      setLoadingPrivate(true);
      const data = await fetchUnlockedPrivateDetails(profile.id);
      if (active) {
        setPrivateDetails(data);
        setLoadingPrivate(false);
      }
    };
    loadPrivate();
    return () => {
      active = false;
    };
  }, [user, hasPrivateAccess, profile.id]);

  const matchResult = calculatePreferenceMatch(viewerProfile, profile);
  const wa = buildWhatsappContactUrl(
    profile.profileCode,
    settings.officialWhatsapp,
    hasPrivateAccess ? privateDetails : null
  );

  const canShowPhoto =
    Boolean(profile.photoUrl) &&
    profile.showPhotoPublicly &&
    profile.photoConsentAccepted &&
    !imgFailed;

  const handleUnlock = async (level: UnlockLevel, useSub: boolean) => {
    if (!user) {
      onOpenAuth();
      return;
    }
    setUnlockError(null);
    setUnlockMessage(null);
    setUnlocking(true);

    const cost =
      level === 'complete'
        ? settings.completeUnlockCredits
        : level === 'pdf'
          ? settings.pdfDownloadCredits
          : settings.detailedUnlockCredits;

    try {
      const res = await unlockProfileAtomic({
        uid: user.uid,
        profileId: profile.id,
        profileCode: profile.profileCode,
        level,
        costCredits: useSub ? 0 : cost,
        useSubscriptionId: useSub && activeSubscription ? activeSubscription.id : undefined,
      });

      await refreshUserData();
      const details = await fetchUnlockedPrivateDetails(profile.id);
      setPrivateDetails(details);

      if (level === 'pdf') {
        exportBiodataToPdf(profile, details);
      }

      setUnlockMessage(
        res.alreadyUnlocked
          ? 'এই প্রোফাইলটি পূর্বেই আনলক করা আছে — কোনো অতিরিক্ত ক্রেডিট কাটা হয়নি।'
          : useSub
            ? 'সাবস্ক্রিপশন কোটা দিয়ে প্রোফাইল সফলভাবে আনলক হয়েছে।'
            : `${cost} ক্রেডিট ব্যয়ে প্রোফাইল সফলভাবে আনলক হয়েছে।`
      );
    } catch (err: any) {
      setUnlockError(err?.message || 'আনলক করতে সমস্যা হয়েছে।');
    } finally {
      setUnlocking(false);
    }
  };

  const handleProposalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) { onOpenAuth(); return; }
    setProposalBusy(true);
    setProposalStatus(null);
    try {
      await submitMarriageProposal(profile.id, proposalMessage.trim());
      setProposalStatus('আপনার বিয়ের প্রস্তাব সফলভাবে জমা হয়েছে। অ্যাডমিন টিম পর্যালোচনা করবে।');
      setProposalMessage('');
    } catch (error: any) {
      setProposalStatus(error?.message || 'প্রস্তাব পাঠানো যায়নি।');
    } finally { setProposalBusy(false); }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onOpenAuth();
      return;
    }
    if (reportDetails.trim().length < 5) {
      setReportStatus('বিস্তারিত কারণ লিখুন (কমপক্ষে ৫ অক্ষর)।');
      return;
    }
    try {
      await submitProfileReport({
        reporterUserId: user.uid,
        profileId: profile.id,
        profileCode: profile.profileCode,
        reason: reportReason,
        details: reportDetails.trim(),
      });
      setReportStatus('আপনার অভিযোগ সফলভাবে মডারেটর টিমের কাছে জমা হয়েছে।');
      setReportDetails('');
      setTimeout(() => {
        setReportOpen(false);
        setReportStatus(null);
      }, 1400);
    } catch (err: any) {
      setReportStatus(err?.message || 'রিপোর্ট জমা দেওয়া যায়নি।');
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 lg:pb-12">
      {/* Top Breadcrumb Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#174DAA] hover:text-[#102B59]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>তালিকায় ফিরে যান</span>
        </button>

        <div className="flex items-center gap-3 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1 font-mono tabular-nums">
            <Eye className="w-3.5 h-3.5" />
            {profile.viewsCount} বার দেখা হয়েছে
          </span>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => onToggleFavourite(profile)}
            className={`inline-flex items-center gap-1 font-semibold ${
              isFavourite ? 'text-[#174DAA]' : 'text-slate-600 hover:text-[#102B59]'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${isFavourite ? 'fill-[#FFC928] text-[#102B59]' : ''}`} />
            <span>{isFavourite ? 'ফেভারিটে সংরক্ষিত' : 'ফেভারিট করুন'}</span>
          </button>
          {!isOwner && <>
            <span aria-hidden="true">·</span>
            <button type="button" onClick={() => user ? setProposalOpen(v => !v) : onOpenAuth()} className="inline-flex items-center gap-1 font-semibold text-[#174DAA] hover:text-[#102B59]">
              <HeartHandshake className="w-3.5 h-3.5"/><span>বিয়ের প্রস্তাব</span>
            </button>
          </>}
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => (user ? setReportOpen(true) : onOpenAuth())}
            className="inline-flex items-center gap-1 text-slate-500 hover:text-red-600"
          >
            <Flag className="w-3.5 h-3.5" />
            <span>রিপোর্ট</span>
          </button>
        </div>
      </div>

      {proposalOpen && !isOwner && (
        <form onSubmit={handleProposalSubmit} className="mb-6 rounded-2xl border border-blue-200 bg-blue-50 p-4 sm:p-5 space-y-3">
          <div><h3 className="font-bold text-[#102B59]">{profile.profileCode} — বিয়ের প্রস্তাব পাঠান</h3><p className="text-xs text-slate-600 mt-1">আপনার প্রস্তাবটি অ্যাডমিন টিমের কাছে যাবে। প্রয়োজনীয় সংক্ষিপ্ত বার্তা লিখতে পারেন।</p></div>
          <textarea value={proposalMessage} onChange={e => setProposalMessage(e.target.value)} maxLength={1000} rows={3} placeholder="পরিবারের পক্ষ থেকে প্রস্তাব সম্পর্কে সংক্ষিপ্ত বার্তা (ঐচ্ছিক)" className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"/>
          {proposalStatus && <p className="text-xs text-[#102B59]">{proposalStatus}</p>}
          <div className="flex flex-wrap gap-2"><button type="submit" disabled={proposalBusy} className="inline-flex items-center gap-2 rounded-xl bg-[#174DAA] px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50">{proposalBusy ? 'পাঠানো হচ্ছে…' : 'প্রস্তাব জমা দিন'}</button><button type="button" onClick={() => setProposalOpen(false)} className="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-600">বন্ধ করুন</button></div>
        </form>
      )}

      {/* Header Summary Card */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden mb-6">
        <div className="grid grid-cols-1 md:grid-cols-12">
          <div className="md:col-span-4 h-64 md:h-auto bg-[#102B59] relative">
            {canShowPhoto ? (
              <img
                src={profile.photoUrl}
                alt={profile.profileCode}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <DefaultAvatar gender={profile.gender} profileCode={profile.profileCode} />
            )}
          </div>

          <div className="md:col-span-8 p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mb-2">
                <span className="font-mono font-bold text-[#174DAA]">{profile.profileCode}</span>
                <span aria-hidden="true">·</span>
                <span>{profile.gender === 'male' ? 'পাত্রের বায়োডাটা' : 'পাত্রীর বায়োডাটা'}</span>
                <span aria-hidden="true">·</span>
                <span>{MARITAL_STATUS_LABELS[profile.maritalStatus]}</span>
                {profile.isVerified && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                      <BadgeCheck className="w-4 h-4" />
                      অ্যাডমিন যাচাইকৃত
                    </span>
                  </>
                )}
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold text-[#102B59]">
                {profile.displayName}
              </h1>

              <p className="mt-3 text-sm text-slate-600 leading-relaxed">{profile.shortIntro}</p>

              <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-4 pt-5 border-t border-slate-100 text-xs">
                <div>
                  <span className="text-slate-400 block">বয়স</span>
                  <span className="font-bold text-[#102B59] font-mono tabular-nums text-sm">
                    {profile.age} বছর
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">উচ্চতা</span>
                  <span className="font-bold text-[#102B59] text-sm">{profile.height}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">বর্তমান জেলা</span>
                  <span className="font-bold text-[#102B59] text-sm">{profile.district}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">পেশা</span>
                  <span className="font-bold text-[#102B59] text-sm">{profile.profession}</span>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <a
                href={wa.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>
                  {wa.isDirect
                    ? 'অভিভাবকের WhatsApp-এ যোগাযোগ'
                    : 'অফিসিয়াল WhatsApp মাধ্যমে যোগাযোগ'}
                </span>
              </a>

              {hasPrivateAccess && (
                <button
                  type="button"
                  onClick={() => exportBiodataToPdf(profile, privateDetails)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#174DAA]/30 text-[#174DAA] text-sm font-semibold hover:bg-[#F4F6FA]"
                >
                  <Download className="w-4 h-4" />
                  <span>পিডিএফ ডাউনলোড</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Split: 6 Sections Left + Unlock & Match Sidebar Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          {/* A. Personal Information */}
          <SectionBlock title="A. ব্যক্তিগত তথ্য (Personal Information)">
            <InfoGrid
              items={[
                ['প্রদর্শিত নাম', profile.displayName],
                ['বায়োডাটা আইডি', profile.profileCode],
                ['জন্ম তারিখ', profile.dateOfBirth],
                ['বয়স', `${profile.age} বছর`],
                ['লিঙ্গ', profile.gender === 'male' ? 'পুরুষ (পাত্র)' : 'নারী (পাত্রী)'],
                ['উচ্চতা', profile.height],
                ['বৈবাহিক অবস্থা', MARITAL_STATUS_LABELS[profile.maritalStatus]],
                ['বর্তমান বিভাগ ও জেলা', `${profile.division}, ${profile.district}`],
                ['উপজেলা', profile.upazila || 'উল্লেখ নেই'],
                ['স্থায়ী জেলা', profile.permanentDistrict],
              ]}
            />
          </SectionBlock>

          {/* B. Educational Information */}
          <SectionBlock title="B. শিক্ষাগত তথ্য (Educational Information)">
            <InfoGrid
              items={[
                [
                  'শিক্ষা মাধ্যম',
                  profile.education?.medium === 'madrasa'
                    ? 'মাদ্রাসা শিক্ষা'
                    : profile.education?.medium === 'both'
                      ? 'জেনারেল ও মাদ্রাসা উভয়'
                      : 'জেনারেল শিক্ষা',
                ],
                ['সর্বোচ্চ যোগ্যতা', profile.education?.highestQualification],
                ['জেনারেল শিক্ষা', profile.education?.generalEducation],
                ['মাদ্রাসা শিক্ষা (কামিল/ফাজিল/আলিম/দাখিল)', profile.education?.madrasaDegree],
                ['প্রতিষ্ঠানের নাম', profile.education?.institutionName],
                ['অন্যান্য শিক্ষা', profile.education?.otherEducation],
              ]}
            />
          </SectionBlock>

          {/* C. Religious Information */}
          <SectionBlock title="C. দ্বীনি তথ্য (Religious Information)">
            <InfoGrid
              items={[
                ['পাঁচ ওয়াক্ত নামাজ', profile.religiousInfo?.fiveDailyPrayers],
                ['কুরআন তিলাওয়াত', profile.religiousInfo?.quranRecitation],
                ['দ্বীনি পরিবেশ', profile.religiousInfo?.religiousEnvironment],
                ['সুন্নাহ অনুশীলন', profile.religiousInfo?.sunnahPractice],
                ['ইসলামিক জ্ঞান', profile.religiousInfo?.islamicKnowledge],
                [
                  'দ্বীনি কার্যক্রম',
                  (profile.religiousInfo?.islamicActivities || []).join(', ') || 'উল্লেখ নেই',
                ],
              ]}
            />
          </SectionBlock>

          {/* D. Family Information */}
          <SectionBlock title="D. পারিবারিক তথ্য (Family Information)">
            <InfoGrid
              items={[
                ['পিতার পেশা', profile.familyInfo?.fatherOccupation],
                ['মাতার তথ্য', profile.familyInfo?.motherInfo],
                [
                  'ভাই-বোনের সংখ্যা',
                  `${profile.familyInfo?.brothersCount ?? 0} ভাই, ${profile.familyInfo?.sistersCount ?? 0} বোন`,
                ],
                ['পরিবারের দ্বীনি পরিবেশ', profile.familyInfo?.familyReligiousEnvironment],
                ['পারিবারিক অবস্থান', profile.familyInfo?.familyBackground],
              ]}
            />
          </SectionBlock>

          {/* E. Personal Preferences */}
          <SectionBlock title="E. ব্যক্তিগত পছন্দ (Personal Preferences)">
            <InfoGrid
              items={[
                ['প্রিয় ইসলামিক আলেম', profile.preferences?.favouriteScholars],
                ['প্রিয় ইসলামিক বই', profile.preferences?.favouriteBooks],
                ['প্রিয় লেখক', profile.preferences?.favouriteAuthors],
                ['প্রিয় দ্বীনি প্রতিষ্ঠান', profile.preferences?.favouriteInstitutions],
                ['জীবনসঙ্গী সম্পর্কে ভাবনা', profile.preferences?.lifePartnerNote],
              ]}
            />
          </SectionBlock>

          {/* F. Marriage Expectations */}
          <SectionBlock title="F. বিবাহ সংক্রান্ত প্রত্যাশা (Marriage Expectations)">
            <InfoGrid
              items={[
                [
                  'প্রত্যাশিত বয়স',
                  `${profile.expectations?.expectedAgeMin || 18} থেকে ${profile.expectations?.expectedAgeMax || 40} বছর`,
                ],
                ['প্রত্যাশিত শিক্ষা', profile.expectations?.preferredEducation],
                ['প্রত্যাশিত জেলা', profile.expectations?.preferredDistrict],
                ['দ্বীনি প্রত্যাশা', profile.expectations?.religiousExpectations],
                ['পারিবারিক প্রত্যাশা', profile.expectations?.familyExpectations],
                ['অন্যান্য শর্তাবলী', profile.expectations?.otherRequirements],
              ]}
            />
          </SectionBlock>
        </div>

        {/* Right Sticky Column: Private Contact Vault & Preference Matching */}
        <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-20">
          {/* Private Contact / Unlock Card */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6">
            <div className="flex items-center gap-2.5 mb-3">
              <div className="w-9 h-9 rounded-xl bg-[#102B59] text-[#FFC928] flex items-center justify-center">
                {hasPrivateAccess ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
              </div>
              <div>
                <h2 className="text-base font-bold text-[#102B59]">
                  {hasPrivateAccess
                    ? 'আনলককৃত অভিভাবক যোগাযোগ'
                    : 'অভিভাবকের যোগাযোগ ও গোপন তথ্য'}
                </h2>
                <p className="text-[11px] text-slate-500">
                  {hasPrivateAccess
                    ? 'আপনার অ্যাকাউন্টে স্থায়ীভাবে সংরক্ষিত'
                    : 'অনুমতি ও ক্রেডিট ছাড়া ব্যক্তিগত তথ্য প্রদর্শিত হয় না'}
                </p>
              </div>
            </div>

            {unlockMessage && (
              <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{unlockMessage}</span>
              </div>
            )}

            {unlockError && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 space-y-2">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{unlockError}</span>
                </div>
                <button
                  type="button"
                  onClick={onOpenWalletRecharge}
                  className="text-xs font-bold underline text-[#174DAA]"
                >
                  এখনই ওয়ালেট রিচার্জ করুন →
                </button>
              </div>
            )}

            {hasPrivateAccess ? (
              loadingPrivate ? (
                <div className="py-6 text-center text-xs text-slate-500">
                  সংরক্ষিত যোগাযোগ তথ্য লোড হচ্ছে...
                </div>
              ) : privateDetails ? (
                <div className="space-y-3 text-xs pt-2 border-t border-slate-100">
                  <div>
                    <span className="text-slate-400 block">পূর্ণ নাম</span>
                    <span className="font-bold text-[#102B59] text-sm">
                      {privateDetails.fullLegalName}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">অভিভাবকের নাম ও সম্পর্ক</span>
                    <span className="font-semibold text-[#102B59]">
                      {privateDetails.guardianName} ({privateDetails.guardianRelation})
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F4F6FA] border border-slate-200">
                    <span className="text-slate-500 block mb-1">অভিভাবকের ফোন নম্বর</span>
                    <a
                      href={`tel:${privateDetails.guardianPhone}`}
                      className="inline-flex items-center gap-2 font-mono font-bold text-base text-[#174DAA]"
                    >
                      <Phone className="w-4 h-4" />
                      {privateDetails.guardianPhone}
                    </a>
                  </div>
                  <div>
                    <span className="text-slate-400 block">বর্তমান পূর্ণ ঠিকানা</span>
                    <span className="text-slate-700">{privateDetails.currentFullAddress}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">স্থায়ী পূর্ণ ঠিকানা</span>
                    <span className="text-slate-700">{privateDetails.permanentFullAddress}</span>
                  </div>
                  {privateDetails.additionalNotes && (
                    <div>
                      <span className="text-slate-400 block">অতিরিক্ত নোট</span>
                      <span className="text-slate-700">{privateDetails.additionalNotes}</span>
                    </div>
                  )}
                  <div className="pt-2 flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => exportBiodataToPdf(profile, privateDetails)}
                      className="w-full py-2.5 px-4 rounded-xl bg-[#102B59] text-white text-xs font-semibold hover:bg-[#123B78] inline-flex items-center justify-center gap-2"
                    >
                      <Download className="w-4 h-4 text-[#FFC928]" />
                      <span>সম্পূর্ণ বায়োডাটা PDF ডাউনলোড করুন</span>
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-500">
                  এই প্রোফাইলের জন্য আলাদা যোগাযোগ তথ্য এখনও সংযুক্ত করা হয়নি।
                </p>
              )
            ) : (
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <p className="text-xs text-slate-600 leading-relaxed">
                  অভিভাবকের ফোন নম্বর, হোয়াটসঅ্যাপ ও পূর্ণ ঠিকানা দেখতে নিচের যেকোনো একটি
                  পদ্ধতি বেছে নিন। একবার আনলক করলে দ্বিতীয়বার আর ক্রেডিট কাটবে না।
                </p>

                {user && wallet && (
                  <div className="flex items-center justify-between text-xs p-3 rounded-xl bg-[#F4F6FA] border border-slate-200">
                    <span className="inline-flex items-center gap-1.5 text-slate-600">
                      <Wallet className="w-3.5 h-3.5 text-[#174DAA]" />
                      আপনার ওয়ালেট ব্যালেন্স
                    </span>
                    <span className="font-mono font-bold tabular-nums text-[#102B59]">
                      {wallet.balance} ক্রেডিট
                    </span>
                  </div>
                )}

                {activeSubscription && (
                  <button
                    type="button"
                    disabled={unlocking}
                    onClick={() => handleUnlock('complete', true)}
                    className="w-full py-3 px-4 rounded-xl bg-[#FFC928] text-[#102B59] font-bold text-xs hover:bg-[#FFD43B] transition-colors disabled:opacity-60"
                  >
                    মেম্বারশিপ কোটা দিয়ে আনলক করুন (বাকি{' '}
                    {activeSubscription.unlocksTotal - activeSubscription.unlocksUsed}টি)
                  </button>
                )}

                <button
                  type="button"
                  disabled={unlocking}
                  onClick={() => handleUnlock('detailed', false)}
                  className="w-full py-3 px-4 rounded-xl bg-[#174DAA] text-white font-semibold text-xs hover:bg-[#123B78] transition-colors disabled:opacity-60"
                >
                  {unlocking
                    ? 'লেনদেন প্রক্রিয়াধীন...'
                    : `${settings.detailedUnlockCredits} ক্রেডিট দিয়ে বিস্তারিত দেখুন`}
                </button>

                <button
                  type="button"
                  disabled={unlocking}
                  onClick={() => handleUnlock('complete', false)}
                  className="w-full py-2.5 px-4 rounded-xl border border-[#174DAA]/30 text-[#174DAA] font-semibold text-xs hover:bg-[#F4F6FA] transition-colors disabled:opacity-60"
                >
                  {settings.completeUnlockCredits} ক্রেডিট দিয়ে সম্পূর্ণ বায়োডাটা আনলক
                </button>

                <button
                  type="button"
                  disabled={unlocking}
                  onClick={() => handleUnlock('pdf', false)}
                  className="w-full py-2.5 px-4 rounded-xl border border-slate-200 text-slate-700 font-semibold text-xs hover:bg-slate-50 transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{settings.pdfDownloadCredits} ক্রেডিট দিয়ে PDF ডাউনলোড</span>
                </button>
              </div>
            )}
          </div>

          {/* Preference Matching Breakdown */}
          {matchResult && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-[#102B59]">পছন্দের সামঞ্জস্য বিশ্লেষণ</h3>
                <span className="font-mono font-bold text-lg tabular-nums text-[#174DAA]">
                  {matchResult.score}%
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden mb-4">
                <div
                  className="h-full bg-[#174DAA] rounded-full"
                  style={{ width: `${matchResult.score}%` }}
                />
              </div>
              <ul className="space-y-2 text-xs">
                {matchResult.factors.map((f) => (
                  <li key={f.label} className="flex items-center justify-between">
                    <span className="text-slate-600">{f.label}</span>
                    <span
                      className={`font-mono tabular-nums font-semibold ${
                        f.matched ? 'text-emerald-700' : 'text-slate-400'
                      }`}
                    >
                      {f.points}/{f.maxPoints}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 pt-3 border-t border-slate-100 text-[11px] text-slate-500">
                দ্রষ্টব্য: এটি কেবল প্রদত্ত তথ্যের ভিত্তিতে সামঞ্জস্যের ধারণা দেয়, বিয়ের নিশ্চয়তা নয়।
              </p>
            </div>
          )}

          {/* Privacy Guarantee Box */}
          <div className="bg-[#102B59] text-white rounded-2xl p-5 text-xs space-y-2">
            <div className="flex items-center gap-2 text-[#FFC928] font-bold">
              <ShieldCheck className="w-4 h-4" />
              <span>গোপনীয়তা ও শরিয়াহ নিরাপত্তা</span>
            </div>
            <p className="text-slate-300 leading-relaxed">
              সকল আনলক লেনদেন সার্ভার-সাইড অ্যাটোমিক ট্রানজেকশনে সম্পন্ন হয়। প্রাপ্ত তথ্য কেবল
              বিবাহের পারিবারিক আলাপের উদ্দেশ্যেই ব্যবহার করবেন।
            </p>
          </div>
        </aside>
      </div>

      {/* Report Modal */}
      {reportOpen && (
        <div className="fixed inset-0 z-50 bg-[#102B59]/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6">
            <h3 className="text-base font-bold text-[#102B59] mb-1">
              প্রোফাইল রিপোর্ট করুন ({profile.profileCode})
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              কোনো অসত্য তথ্য, অপ্রাপ্তবয়স্ক প্রার্থী বা শরিয়াহবিরোধী আচরণ দেখলে আমাদের জানান।
            </p>
            <form onSubmit={handleReportSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">কারণ</label>
                <select
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  <option>অসত্য বা বিভ্রান্তিকর তথ্য</option>
                  <option>হিল্লা বা শরিয়াহবিরোধী প্রস্তাব</option>
                  <option>অপ্রাপ্তবয়স্ক (১৮ বছরের কম) সন্দেহ</option>
                  <option>ভুল যোগাযোগ নম্বর বা অসদাচরণ</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">
                  বিস্তারিত বিবরণ *
                </label>
                <textarea
                  rows={3}
                  required
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder="অভিযোগের বিস্তারিত লিখুন..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              {reportStatus && <p className="text-xs font-semibold text-[#174DAA]">{reportStatus}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReportOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700"
                >
                  রিপোর্ট জমা দিন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

const SectionBlock: React.FC<{ title: string; children: React.ReactNode }> = ({
  title,
  children,
}) => (
  <section className="bg-white rounded-2xl border border-slate-200 p-6">
    <h2 className="text-base font-bold text-[#102B59] pb-3 mb-4 border-b border-slate-100">
      {title}
    </h2>
    {children}
  </section>
);

const InfoGrid: React.FC<{ items: [string, string | undefined][] }> = ({ items }) => (
  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3.5 text-sm">
    {items.map(([label, val]) => (
      <div key={label} className="pb-2 border-b border-slate-50 last:border-0">
        <dt className="text-xs text-slate-500">{label}</dt>
        <dd className="font-medium text-[#102B59] mt-0.5 break-words">
          {val && val.trim() ? val : 'উল্লেখ করা হয়নি'}
        </dd>
      </div>
    ))}
  </dl>
);
