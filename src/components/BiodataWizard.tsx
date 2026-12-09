import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  ALL_DISTRICTS,
  BANGLADESH_DIVISIONS,
  FAMILY_BACKGROUND_OPTIONS,
  GENERAL_EDUCATIONS,
  HEIGHT_OPTIONS,
  ISLAMIC_ACTIVITY_OPTIONS,
  MADRASA_DEGREES,
  MARITAL_STATUS_LABELS,
  RELIGIOUS_PRACTICE_OPTIONS,
} from '../constants/bangladesh';
import { calculateAgeFromDob } from '../lib/matching';
import {
  fetchUnlockedPrivateDetails,
  submitNewBiodata,
  updateOwnBiodata,
} from '../services/db';
import { DefaultAvatar } from './DefaultAvatar';
import type { BiodataProfile, Gender, MaritalStatus } from '../types';

const STEP_LABELS = [
  '১. মৌলিক তথ্য',
  '২. শিক্ষাগত তথ্য',
  '৩. দ্বীনি তথ্য',
  '৪. পারিবারিক তথ্য',
  '৫. প্রিয় আলেম ও বই',
  '৬. জীবনসঙ্গী প্রত্যাশা',
  '৭. ছবি ও পর্দা',
  '৮. অভিভাবক ও সম্মতি',
  '৯. প্রিভিউ ও জমা',
];

interface BiodataWizardProps {
  editingProfile?: BiodataProfile | null;
  onOpenAuth: () => void;
  onSubmitted: (profileCode: string) => void;
}

export const BiodataWizard: React.FC<BiodataWizardProps> = ({
  editingProfile = null,
  onOpenAuth,
  onSubmitted,
}) => {
  const { user, account, refreshUserData } = useAuth();
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Step 1: Basic
  const [displayName, setDisplayName] = useState(editingProfile?.displayName || '');
  const [gender, setGender] = useState<Gender>(
    editingProfile?.gender || account?.gender || 'male'
  );
  const [dateOfBirth, setDateOfBirth] = useState(editingProfile?.dateOfBirth || '1998-05-15');
  const [height, setHeight] = useState(editingProfile?.height || '৫ ফুট ৬ ইঞ্চি');
  const [maritalStatus, setMaritalStatus] = useState<MaritalStatus>(
    editingProfile?.maritalStatus || 'unmarried'
  );
  const [division, setDivision] = useState(editingProfile?.division || 'ঢাকা');
  const [district, setDistrict] = useState(editingProfile?.district || 'ঢাকা');
  const [upazila, setUpazila] = useState(editingProfile?.upazila || '');
  const [permanentDistrict, setPermanentDistrict] = useState(
    editingProfile?.permanentDistrict || 'ঢাকা'
  );
  const [profession, setProfession] = useState(editingProfile?.profession || '');
  const [shortIntro, setShortIntro] = useState(editingProfile?.shortIntro || '');

  // Step 2: Education
  const [eduMedium, setEduMedium] = useState<'general' | 'madrasa' | 'both'>(
    editingProfile?.education?.medium || 'general'
  );
  const [generalEducation, setGeneralEducation] = useState(
    editingProfile?.education?.generalEducation || 'স্নাতক / অনার্স'
  );
  const [madrasaDegree, setMadrasaDegree] = useState(
    editingProfile?.education?.madrasaDegree || 'প্রযোজ্য নয়'
  );
  const [highestQualification, setHighestQualification] = useState(
    editingProfile?.education?.highestQualification || ''
  );
  const [institutionName, setInstitutionName] = useState(
    editingProfile?.education?.institutionName || ''
  );
  const [otherEducation, setOtherEducation] = useState(
    editingProfile?.education?.otherEducation || ''
  );

  // Step 3: Religious
  const [fiveDailyPrayers, setFiveDailyPrayers] = useState(
    editingProfile?.religiousInfo?.fiveDailyPrayers || RELIGIOUS_PRACTICE_OPTIONS[0]
  );
  const [quranRecitation, setQuranRecitation] = useState(
    editingProfile?.religiousInfo?.quranRecitation || 'শুদ্ধভাবে তিলাওয়াত করতে পারি'
  );
  const [religiousEnvironment, setReligiousEnvironment] = useState(
    editingProfile?.religiousInfo?.religiousEnvironment || 'দ্বীনি ও পর্দাশীল'
  );
  const [sunnahPractice, setSunnahPractice] = useState(
    editingProfile?.religiousInfo?.sunnahPractice || ''
  );
  const [islamicActivities, setIslamicActivities] = useState<string[]>(
    editingProfile?.religiousInfo?.islamicActivities || [ISLAMIC_ACTIVITY_OPTIONS[0]]
  );
  const [islamicKnowledge, setIslamicKnowledge] = useState(
    editingProfile?.religiousInfo?.islamicKnowledge || 'মৌলিক ফরজ ইলম ও সীরাত চর্চা'
  );

  // Step 4: Family
  const [fatherOccupation, setFatherOccupation] = useState(
    editingProfile?.familyInfo?.fatherOccupation || ''
  );
  const [motherInfo, setMotherInfo] = useState(editingProfile?.familyInfo?.motherInfo || 'গৃহিণী');
  const [brothersCount, setBrothersCount] = useState(
    editingProfile?.familyInfo?.brothersCount ?? 1
  );
  const [sistersCount, setSistersCount] = useState(
    editingProfile?.familyInfo?.sistersCount ?? 1
  );
  const [familyReligiousEnvironment, setFamilyReligiousEnvironment] = useState(
    editingProfile?.familyInfo?.familyReligiousEnvironment || 'দ্বীনি ও পরহেযগার পরিবেশ'
  );
  const [familyBackground, setFamilyBackground] = useState(
    editingProfile?.familyInfo?.familyBackground || FAMILY_BACKGROUND_OPTIONS[0]
  );

  // Step 5: Scholars & Books
  const [favouriteScholars, setFavouriteScholars] = useState(
    editingProfile?.preferences?.favouriteScholars || ''
  );
  const [favouriteBooks, setFavouriteBooks] = useState(
    editingProfile?.preferences?.favouriteBooks || ''
  );
  const [favouriteAuthors, setFavouriteAuthors] = useState(
    editingProfile?.preferences?.favouriteAuthors || ''
  );
  const [favouriteInstitutions, setFavouriteInstitutions] = useState(
    editingProfile?.preferences?.favouriteInstitutions || ''
  );
  const [lifePartnerNote, setLifePartnerNote] = useState(
    editingProfile?.preferences?.lifePartnerNote || ''
  );

  // Step 6: Marriage Preferences
  const [expectedAgeMin, setExpectedAgeMin] = useState(
    editingProfile?.expectations?.expectedAgeMin ?? 20
  );
  const [expectedAgeMax, setExpectedAgeMax] = useState(
    editingProfile?.expectations?.expectedAgeMax ?? 32
  );
  const [preferredEducation, setPreferredEducation] = useState(
    editingProfile?.expectations?.preferredEducation || 'স্নাতক বা সমমান / আলিমা'
  );
  const [preferredDistrict, setPreferredDistrict] = useState(
    editingProfile?.expectations?.preferredDistrict || 'যেকোনো জেলা'
  );
  const [preferredMaritalStatus, setPreferredMaritalStatus] = useState<string[]>(
    editingProfile?.expectations?.preferredMaritalStatus || ['unmarried']
  );
  const [religiousExpectations, setReligiousExpectations] = useState(
    editingProfile?.expectations?.religiousExpectations || ''
  );
  const [familyExpectations, setFamilyExpectations] = useState(
    editingProfile?.expectations?.familyExpectations || ''
  );
  const [otherRequirements, setOtherRequirements] = useState(
    editingProfile?.expectations?.otherRequirements || ''
  );

  // Step 7: Photo Upload & Privacy
  const [photoUrl, setPhotoUrl] = useState(editingProfile?.photoUrl || '');
  const [showPhotoPublicly, setShowPhotoPublicly] = useState(
    editingProfile?.showPhotoPublicly || false
  );
  const [photoConsentAccepted, setPhotoConsentAccepted] = useState(
    editingProfile?.photoConsentAccepted || false
  );

  // Step 8: Private Contact & Consent
  const [fullLegalName, setFullLegalName] = useState(account?.fullName || '');
  const [guardianName, setGuardianName] = useState('');
  const [guardianRelation, setGuardianRelation] = useState('পিতা');
  const [guardianPhone, setGuardianPhone] = useState(account?.mobile || '');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [allowDirectWhatsapp, setAllowDirectWhatsapp] = useState(false);
  const [currentFullAddress, setCurrentFullAddress] = useState('');
  const [permanentFullAddress, setPermanentFullAddress] = useState('');
  const [nidLastFour, setNidLastFour] = useState('');
  const [additionalNotes, setAdditionalNotes] = useState('');
  const [consentTruthful, setConsentTruthful] = useState(false);
  const [consentAntiHalala, setConsentAntiHalala] = useState(false);

  useEffect(() => {
    if (editingProfile && user) {
      fetchUnlockedPrivateDetails(editingProfile.id).then((priv) => {
        if (priv) {
          setFullLegalName(priv.fullLegalName);
          setGuardianName(priv.guardianName);
          setGuardianRelation(priv.guardianRelation);
          setGuardianPhone(priv.guardianPhone);
          setWhatsappNumber(priv.whatsappNumber);
          setAllowDirectWhatsapp(priv.allowDirectWhatsapp);
          setCurrentFullAddress(priv.currentFullAddress);
          setPermanentFullAddress(priv.permanentFullAddress);
          setNidLastFour(priv.nidLastFour);
          setAdditionalNotes(priv.additionalNotes);
        }
      });
    }
  }, [editingProfile, user]);

  const computedAge = calculateAgeFromDob(dateOfBirth);
  const divDistricts = BANGLADESH_DIVISIONS[division] || ALL_DISTRICTS;

  if (!user) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <div className="bg-white rounded-2xl border border-slate-200 p-10">
          <ShieldCheck className="w-12 h-12 text-[#174DAA] mx-auto mb-3" />
          <h1 className="text-xl font-bold text-[#102B59]">
            বায়োডাটা জমা দিতে প্রথমে লগইন করুন
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            আপনার বায়োডাটা ও ব্যক্তিগত যোগাযোগের নিরাপত্তার জন্য ভেরিফাইড অ্যাকাউন্ট প্রয়োজন।
          </p>
          <button
            type="button"
            onClick={onOpenAuth}
            className="mt-6 px-6 py-3 rounded-xl bg-[#174DAA] text-white font-semibold text-sm hover:bg-[#123B78]"
          >
            লগইন / রেজিস্ট্রেশন করুন
          </button>
        </div>
      </div>
    );
  }

  const toggleActivity = (item: string) => {
    setIslamicActivities((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    );
  };

  const togglePrefMarital = (statusKey: string) => {
    setPreferredMaritalStatus((prev) =>
      prev.includes(statusKey) ? prev.filter((x) => x !== statusKey) : [...prev, statusKey]
    );
  };

  const handlePhotoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('শুধুমাত্র JPG, PNG বা WEBP ছবি অনুমোদিত।');
      return;
    }
    if (file.size > 1.5 * 1024 * 1024) {
      setError('ছবির সাইজ সর্বোচ্চ ১.৫ মেগাবাইট হতে হবে।');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      // Compress via canvas so photoUrl remains lightweight and strictly within Firestore validation bounds
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxSide = 220;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const compressed = canvas.toDataURL('image/jpeg', 0.65);
          if (compressed.length <= 980) {
            setPhotoUrl(compressed);
          } else {
            setError(
              'লোকাল ছবি সরাসরি সংরক্ষণে সাইজ বেশি; অনুগ্রহ করে নিরাপদ ইমেজ URL দিন অথবা শালীন ডিফল্ট অ্যাভাটার ব্যবহার করুন।'
            );
          }
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const validateStep = (currentStep: number): string | null => {
    if (currentStep === 1) {
      if (displayName.trim().length < 2) return 'প্রদর্শিত নাম লিখুন।';
      if (computedAge < 18) return '১৮ বছরের কম বয়সীদের বিয়ের বায়োডাটা গ্রহণ করা হয় না।';
      if (profession.trim().length < 2) return 'আপনার পেশা উল্লেখ করুন।';
      if (shortIntro.trim().length < 10) return 'সংক্ষিপ্ত পরিচিতি কমপক্ষে ১০ অক্ষরে লিখুন।';
    }
    if (currentStep === 2) {
      if (highestQualification.trim().length < 2) return 'সর্বোচ্চ শিক্ষাগত যোগ্যতা লিখুন।';
    }
    if (currentStep === 4) {
      if (fatherOccupation.trim().length < 2) return 'পিতার পেশা উল্লেখ করুন।';
    }
    if (currentStep === 7) {
      if (photoUrl.trim() && !/^https?:\/\/|^data:image\/(jpeg|png|webp);base64,/.test(photoUrl.trim())) {
        return 'ছবির URL অবশ্যই বৈধ https:// লিংক হতে হবে।';
      }
      if (showPhotoPublicly && !photoConsentAccepted) {
        return 'ছবি প্রকাশ করতে হলে স্পষ্ট সম্মতি চেকবক্সে টিক দিন।';
      }
    }
    if (currentStep === 8) {
      if (fullLegalName.trim().length < 2) return 'পূর্ণ নাম লিখুন।';
      if (guardianName.trim().length < 2) return 'অভিভাবকের নাম লিখুন।';
      if (guardianPhone.trim().length < 6) return 'অভিভাবকের সঠিক ফোন নম্বর দিন।';
      if (currentFullAddress.trim().length < 4) return 'বর্তমান পূর্ণ ঠিকানা লিখুন।';
      if (permanentFullAddress.trim().length < 4) return 'স্থায়ী পূর্ণ ঠিকানা লিখুন।';
      if (!consentTruthful || !consentAntiHalala) {
        return 'সকল শরিয়াহ ও সত্যতার অঙ্গীকারনামায় সম্মতি প্রদান আবশ্যক।';
      }
    }
    return null;
  };

  const handleNext = () => {
    const err = validateStep(step);
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    setStep((s) => Math.min(9, s + 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async () => {
    for (const s of [1, 2, 4, 7, 8]) {
      const err = validateStep(s);
      if (err) {
        setStep(s);
        setError(err);
        return;
      }
    }

    setSubmitting(true);
    setError(null);

    const category =
      maritalStatus !== 'unmarried' ? 'special' : gender === 'male' ? 'groom' : 'bride';

    const publicPayload = {
      displayName: displayName.trim(),
      gender,
      dateOfBirth,
      age: computedAge,
      height,
      maritalStatus,
      category: category as 'groom' | 'bride' | 'special',
      division,
      district,
      upazila: upazila.trim(),
      permanentDistrict,
      profession: profession.trim(),
      shortIntro: shortIntro.trim(),
      education: {
        medium: eduMedium,
        generalEducation,
        madrasaEducation: madrasaDegree,
        highestQualification: highestQualification.trim(),
        institutionName: institutionName.trim(),
        madrasaDegree,
        otherEducation: otherEducation.trim(),
      },
      religiousInfo: {
        fiveDailyPrayers,
        quranRecitation,
        religiousEnvironment,
        sunnahPractice: sunnahPractice.trim(),
        islamicActivities,
        islamicKnowledge,
      },
      familyInfo: {
        fatherOccupation: fatherOccupation.trim(),
        motherInfo: motherInfo.trim(),
        brothersCount: Number(brothersCount) || 0,
        sistersCount: Number(sistersCount) || 0,
        familyReligiousEnvironment,
        familyBackground,
      },
      preferences: {
        favouriteScholars: favouriteScholars.trim(),
        favouriteBooks: favouriteBooks.trim(),
        favouriteAuthors: favouriteAuthors.trim(),
        favouriteInstitutions: favouriteInstitutions.trim(),
        lifePartnerNote: lifePartnerNote.trim(),
      },
      expectations: {
        expectedAgeMin: Math.max(18, Number(expectedAgeMin) || 18),
        expectedAgeMax: Math.max(18, Number(expectedAgeMax) || 40),
        preferredEducation: preferredEducation.trim(),
        preferredDistrict,
        preferredMaritalStatus,
        religiousExpectations: religiousExpectations.trim(),
        familyExpectations: familyExpectations.trim(),
        otherRequirements: otherRequirements.trim(),
      },
      photoUrl: photoUrl.trim(),
      showPhotoPublicly: Boolean(photoUrl.trim() && showPhotoPublicly && photoConsentAccepted),
      photoConsentAccepted,
      allowWhatsappContact: allowDirectWhatsapp,
    };

    const privatePayload = {
      fullLegalName: fullLegalName.trim(),
      guardianName: guardianName.trim(),
      guardianRelation: guardianRelation.trim(),
      guardianPhone: guardianPhone.trim(),
      whatsappNumber: whatsappNumber.trim(),
      allowDirectWhatsapp,
      currentFullAddress: currentFullAddress.trim(),
      permanentFullAddress: permanentFullAddress.trim(),
      nidLastFour: nidLastFour.trim(),
      additionalNotes: additionalNotes.trim(),
    };

    try {
      let code = editingProfile?.profileCode || '';
      if (editingProfile) {
        await updateOwnBiodata({
          profileId: editingProfile.id,
          uid: user.uid,
          publicData: publicPayload,
          privateData: privatePayload,
          nextStatus: 'pending',
        });
      } else {
        const res = await submitNewBiodata({
          uid: user.uid,
          publicData: publicPayload,
          privateData: privatePayload,
        });
        code = res.profileCode;
      }
      await refreshUserData();
      onSubmitted(code);
    } catch (err: any) {
      setError(err?.message || 'বায়োডাটা জমা দিতে সমস্যা হয়েছে।');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 lg:pb-12">
      <div className="mb-6">
        <p className="text-xs font-semibold text-[#174DAA] mb-1">
          {editingProfile ? `বায়োডাটা সম্পাদনা (${editingProfile.profileCode})` : 'নতুন বায়োডাটা জমা দিন'}
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#102B59]">
          ৯ ধাপের ইসলামিক বিবাহ বায়োডাটা ফর্ম
        </h1>
      </div>

      {/* Progress Bar & Step Indicators */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 mb-6">
        <div className="flex items-center justify-between text-xs font-semibold text-[#102B59] mb-2">
          <span>{STEP_LABELS[step - 1]}</span>
          <span className="font-mono tabular-nums text-[#174DAA]">ধাপ {step} / ৯</span>
        </div>
        <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
          <div
            className="h-full bg-[#174DAA] transition-all duration-300"
            style={{ width: `${(step / 9) * 100}%` }}
          />
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {STEP_LABELS.map((lbl, idx) => {
            const num = idx + 1;
            const active = num === step;
            const done = num < step;
            return (
              <button
                key={lbl}
                type="button"
                onClick={() => {
                  if (num <= step) {
                    setError(null);
                    setStep(num);
                  }
                }}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                  active
                    ? 'bg-[#174DAA] text-white'
                    : done
                      ? 'bg-[#FFC928]/25 text-[#102B59]'
                      : 'bg-slate-100 text-slate-400 cursor-default'
                }`}
              >
                {num}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Step Form Surface */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8">
        {error && (
          <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* STEP 1 */}
        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#102B59]">ধাপ ১: মৌলিক তথ্য</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">
                  প্রদর্শিত নাম (Display Name) *
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="যেমন: আব্দুল্লাহ আল মামুন / উম্মে হাবিবা"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">লিঙ্গ *</label>
                <div className="grid grid-cols-2 gap-2">
                  {(['male', 'female'] as Gender[]).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGender(g)}
                      className={`py-2.5 rounded-lg border text-sm font-semibold ${
                        gender === g
                          ? 'bg-[#174DAA] text-white border-[#174DAA]'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      {g === 'male' ? 'পুরুষ (পাত্র)' : 'নারী (পাত্রী)'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">
                  জন্ম তারিখ (বয়স ন্যূনতম ১৮ বছর) *
                </label>
                <input
                  type="date"
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-mono"
                />
                <p
                  className={`mt-1 text-xs font-mono ${
                    computedAge < 18 ? 'text-red-600 font-bold' : 'text-slate-500'
                  }`}
                >
                  বর্তমান বয়স: {computedAge} বছর {computedAge < 18 ? '(১৮+ বাধ্যতামূলক)' : ''}
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">উচ্চতা *</label>
                <select
                  value={height}
                  onChange={(e) => setHeight(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  {HEIGHT_OPTIONS.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">
                  বৈবাহিক অবস্থা *
                </label>
                <select
                  value={maritalStatus}
                  onChange={(e) => setMaritalStatus(e.target.value as MaritalStatus)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  {Object.entries(MARITAL_STATUS_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">পেশা *</label>
                <input
                  type="text"
                  value={profession}
                  onChange={(e) => setProfession(e.target.value)}
                  placeholder="যেমন: সফটওয়্যার ইঞ্জিনিয়ার, শিক্ষক, চিকিৎসক, ছাত্রী"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">
                  বর্তমান বিভাগ *
                </label>
                <select
                  value={division}
                  onChange={(e) => {
                    const nextDiv = e.target.value;
                    setDivision(nextDiv);
                    setDistrict(BANGLADESH_DIVISIONS[nextDiv]?.[0] || 'ঢাকা');
                  }}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  {Object.keys(BANGLADESH_DIVISIONS).map((div) => (
                    <option key={div} value={div}>
                      {div}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">
                  বর্তমান জেলা *
                </label>
                <select
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  {divDistricts.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">
                  উপজেলা / থানা
                </label>
                <input
                  type="text"
                  value={upazila}
                  onChange={(e) => setUpazila(e.target.value)}
                  placeholder="উপজেলা বা থানার নাম"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">
                  স্থায়ী জেলা *
                </label>
                <select
                  value={permanentDistrict}
                  onChange={(e) => setPermanentDistrict(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  {ALL_DISTRICTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#102B59] mb-1">
                সংক্ষিপ্ত পরিচিতি (কার্ডে প্রদর্শিত হবে) *
              </label>
              <textarea
                rows={3}
                maxLength={500}
                value={shortIntro}
                onChange={(e) => setShortIntro(e.target.value)}
                placeholder="আপনার ব্যক্তিত্ব, দ্বীনি জীবনযাপন ও লক্ষ্য সম্পর্কে ২-৩ বাক্যে লিখুন (ব্যক্তিগত ফোন নম্বর এখানে লিখবেন না)..."
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
              />
            </div>
          </div>
        )}

        {/* STEP 2 */}
        {step === 2 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#102B59]">ধাপ ২: শিক্ষাগত তথ্য</h2>
            <div>
              <label className="block text-xs font-semibold text-[#102B59] mb-1.5">
                শিক্ষা মাধ্যম
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'general', label: 'জেনারেল' },
                    { id: 'madrasa', label: 'মাদ্রাসা' },
                    { id: 'both', label: 'উভয়' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setEduMedium(m.id)}
                    className={`py-2.5 rounded-lg border text-xs font-semibold ${
                      eduMedium === m.id
                        ? 'bg-[#174DAA] text-white border-[#174DAA]'
                        : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">
                  সর্বোচ্চ শিক্ষাগত যোগ্যতা *
                </label>
                <input
                  type="text"
                  value={highestQualification}
                  onChange={(e) => setHighestQualification(e.target.value)}
                  placeholder="যেমন: বিএসসি ইন সিএসই / কামিল (হাদিস)"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">
                  জেনারেল শিক্ষা স্তর
                </label>
                <select
                  value={generalEducation}
                  onChange={(e) => setGeneralEducation(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  {GENERAL_EDUCATIONS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">
                  মাদ্রাসা শিক্ষা (কামিল/ফাজিল/আলিম/দাখিল)
                </label>
                <select
                  value={madrasaDegree}
                  onChange={(e) => setMadrasaDegree(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  {MADRASA_DEGREES.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">
                  শিক্ষা প্রতিষ্ঠানের নাম
                </label>
                <input
                  type="text"
                  value={institutionName}
                  onChange={(e) => setInstitutionName(e.target.value)}
                  placeholder="বিশ্ববিদ্যালয় বা মাদ্রাসার নাম"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#102B59] mb-1">
                অন্যান্য শিক্ষা বা পেশাগত প্রশিক্ষণ
              </label>
              <input
                type="text"
                value={otherEducation}
                onChange={(e) => setOtherEducation(e.target.value)}
                placeholder="যেমন: আরবি ভাষা কোর্স, প্রফেশনাল সার্টিফিকেট"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
              />
            </div>
          </div>
        )}

        {/* STEP 3 */}
        {step === 3 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#102B59]">ধাপ ৩: দ্বীনি তথ্য ও আমল</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">
                  পাঁচ ওয়াক্ত নামাজ
                </label>
                <select
                  value={fiveDailyPrayers}
                  onChange={(e) => setFiveDailyPrayers(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  {RELIGIOUS_PRACTICE_OPTIONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">
                  কুরআন তিলাওয়াত
                </label>
                <select
                  value={quranRecitation}
                  onChange={(e) => setQuranRecitation(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  <option>শুদ্ধভাবে তিলাওয়াত করতে পারি</option>
                  <option>তাজবীদসহ নিয়মিত তিলাওয়াত করি</option>
                  <option>হাফেজ / হিফজ সম্পন্ন</option>
                  <option>শুদ্ধভাবে শেখার চেষ্টা করছি</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">
                  দ্বীনি পরিবেশ ও পর্দা
                </label>
                <input
                  type="text"
                  value={religiousEnvironment}
                  onChange={(e) => setReligiousEnvironment(e.target.value)}
                  placeholder="যেমন: ফরজ পর্দা ও মাহরাম মেনে চলি"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">
                  ইসলামিক জ্ঞান ও অধ্যয়ন
                </label>
                <input
                  type="text"
                  value={islamicKnowledge}
                  onChange={(e) => setIslamicKnowledge(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#102B59] mb-1">
                সুন্নাহ অনুশীলন (দাড়ি, পোশাক, হালাল উপার্জন ইত্যাদি)
              </label>
              <textarea
                rows={2}
                value={sunnahPractice}
                onChange={(e) => setSunnahPractice(e.target.value)}
                placeholder="সুন্নাহ অনুযায়ী জীবনযাপনের বিবরণ..."
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#102B59] mb-2">
                ইসলামিক কার্যক্রম (একাধিক নির্বাচন করতে পারেন)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {ISLAMIC_ACTIVITY_OPTIONS.map((act) => (
                  <label
                    key={act}
                    className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 text-xs cursor-pointer hover:bg-slate-50"
                  >
                    <input
                      type="checkbox"
                      checked={islamicActivities.includes(act)}
                      onChange={() => toggleActivity(act)}
                      className="rounded border-slate-300 text-[#174DAA]"
                    />
                    <span>{act}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* STEP 4 */}
        {step === 4 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#102B59]">ধাপ ৪: পারিবারিক তথ্য</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">
                  পিতার পেশা *
                </label>
                <input
                  type="text"
                  value={fatherOccupation}
                  onChange={(e) => setFatherOccupation(e.target.value)}
                  placeholder="যেমন: অবসরপ্রাপ্ত সরকারি কর্মকর্তা / ব্যবসায়ী"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">
                  মাতার তথ্য
                </label>
                <input
                  type="text"
                  value={motherInfo}
                  onChange={(e) => setMotherInfo(e.target.value)}
                  placeholder="যেমন: গৃহিণী / শিক্ষিকা"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">
                  ভাইয়ের সংখ্যা
                </label>
                <input
                  type="number"
                  min={0}
                  max={15}
                  value={brothersCount}
                  onChange={(e) => setBrothersCount(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">
                  বোনের সংখ্যা
                </label>
                <input
                  type="number"
                  min={0}
                  max={15}
                  value={sistersCount}
                  onChange={(e) => setSistersCount(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">
                  পারিবারিক পটভূমি
                </label>
                <select
                  value={familyBackground}
                  onChange={(e) => setFamilyBackground(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  {FAMILY_BACKGROUND_OPTIONS.map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">
                  পরিবারের দ্বীনি পরিবেশ
                </label>
                <input
                  type="text"
                  value={familyReligiousEnvironment}
                  onChange={(e) => setFamilyReligiousEnvironment(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            </div>
          </div>
        )}

        {/* STEP 5 */}
        {step === 5 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#102B59]">
              ধাপ ৫: প্রিয় আলেম, ইসলামিক বই ও ব্যক্তিগত পছন্দ
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">
                  প্রিয় ইসলামিক আলেমগণ
                </label>
                <input
                  type="text"
                  value={favouriteScholars}
                  onChange={(e) => setFavouriteScholars(e.target.value)}
                  placeholder="আপনার অনুসৃত বা প্রিয় আলেমদের নাম"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">
                  প্রিয় ইসলামিক বইসমূহ
                </label>
                <input
                  type="text"
                  value={favouriteBooks}
                  onChange={(e) => setFavouriteBooks(e.target.value)}
                  placeholder="যেমন: আর-রাহীকুল মাখতূম, বেলা ফুরাবার আগে"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">
                  প্রিয় লেখক
                </label>
                <input
                  type="text"
                  value={favouriteAuthors}
                  onChange={(e) => setFavouriteAuthors(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">
                  প্রিয় ইসলামিক প্রতিষ্ঠান
                </label>
                <input
                  type="text"
                  value={favouriteInstitutions}
                  onChange={(e) => setFavouriteInstitutions(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#102B59] mb-1">
                জীবনসঙ্গী সম্পর্কে আপনার মূল প্রত্যাশা ও দৃষ্টিভঙ্গি
              </label>
              <textarea
                rows={3}
                value={lifePartnerNote}
                onChange={(e) => setLifePartnerNote(e.target.value)}
                placeholder="দাম্পত্য জীবন ও পারস্পরিক সহযোগিতা বিষয়ে আপনার ভাবনা লিখুন..."
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
              />
            </div>
          </div>
        )}

        {/* STEP 6 */}
        {step === 6 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#102B59]">
              ধাপ ৬: বিবাহ ও জীবনসঙ্গী সংক্রান্ত প্রত্যাশা (ম্যাচিং নির্ধারক)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">
                  প্রত্যাশিত বয়স (সর্বনিম্ন — সর্বোচ্চ)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min={18}
                    max={80}
                    value={expectedAgeMin}
                    onChange={(e) => setExpectedAgeMin(Number(e.target.value))}
                    className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm font-mono"
                  />
                  <input
                    type="number"
                    min={18}
                    max={80}
                    value={expectedAgeMax}
                    onChange={(e) => setExpectedAgeMax(Number(e.target.value))}
                    className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">
                  প্রত্যাশিত জেলা
                </label>
                <select
                  value={preferredDistrict}
                  onChange={(e) => setPreferredDistrict(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  <option value="যেকোনো জেলা">যেকোনো জেলা</option>
                  {ALL_DISTRICTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">
                  প্রত্যাশিত শিক্ষাগত যোগ্যতা
                </label>
                <input
                  type="text"
                  value={preferredEducation}
                  onChange={(e) => setPreferredEducation(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">
                  দ্বীনি প্রত্যাশা
                </label>
                <input
                  type="text"
                  value={religiousExpectations}
                  onChange={(e) => setReligiousExpectations(e.target.value)}
                  placeholder="যেমন: পাঁচ ওয়াক্ত নামাজি, পর্দাশীল, সৎ চরিত্র"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#102B59] mb-2">
                পছন্দের বৈবাহিক অবস্থা (একাধিক নির্বাচন করুন)
              </label>
              <div className="flex flex-wrap gap-2">
                {Object.entries(MARITAL_STATUS_LABELS).map(([k, lbl]) => {
                  const checked = preferredMaritalStatus.includes(k);
                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() => togglePrefMarital(k)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-medium ${
                        checked
                          ? 'bg-[#174DAA] text-white border-[#174DAA]'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      {lbl}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">
                  পারিবারিক প্রত্যাশা
                </label>
                <input
                  type="text"
                  value={familyExpectations}
                  onChange={(e) => setFamilyExpectations(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">
                  অন্যান্য শর্ত (যদি থাকে)
                </label>
                <input
                  type="text"
                  value={otherRequirements}
                  onChange={(e) => setOtherRequirements(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            </div>
          </div>
        )}

        {/* STEP 7 */}
        {step === 7 && (
          <div className="space-y-5">
            <h2 className="text-lg font-bold text-[#102B59]">
              ধাপ ৭: ছবি আপলোড ও পর্দা নিয়ন্ত্রণ
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              ছবি আপলোড সম্পূর্ণ ঐচ্ছিক। ছবি না দিলে অথবা পর্দার কারণে প্রাইভেট রাখলে শালীন
              ইসলামিক ডিফল্ট অ্যাভাটার প্রদর্শিত হবে। নারীদের ছবি স্পষ্ট সম্মতি ছাড়া কখনো প্রকাশ
              করা হয় না।
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
              <div className="sm:col-span-4 h-48 rounded-2xl overflow-hidden border border-slate-200">
                {photoUrl && showPhotoPublicly ? (
                  <img
                    src={photoUrl}
                    alt="প্রিভিউ"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <DefaultAvatar gender={gender} profileCode="PREVIEW" />
                )}
              </div>

              <div className="sm:col-span-8 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#102B59] mb-1">
                    নিরাপদ ছবি আপলোড (JPG/PNG/WEBP, সর্বোচ্চ ১.৫MB)
                  </label>
                  <label className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-dashed border-slate-300 hover:border-[#174DAA] cursor-pointer text-xs font-semibold text-[#174DAA] bg-[#F4F6FA]">
                    <Upload className="w-4 h-4" />
                    <span>ছবি নির্বাচন করুন</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handlePhotoFile}
                      className="hidden"
                    />
                  </label>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#102B59] mb-1">
                    অথবা ভেরিফাইড ছবির লিংক (ঐচ্ছিক)
                  </label>
                  <input
                    type="url"
                    value={photoUrl}
                    onChange={(e) => setPhotoUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                  />
                </div>

                <label className="flex items-start gap-2.5 text-xs text-[#102B59] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showPhotoPublicly}
                    onChange={(e) => setShowPhotoPublicly(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-[#174DAA]"
                  />
                  <span>আমার ছবি প্রোফাইল কার্ডে প্রদর্শন করতে চাই</span>
                </label>

                {showPhotoPublicly && (
                  <label className="flex items-start gap-2.5 text-xs text-amber-900 bg-amber-50 p-3 rounded-xl border border-amber-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={photoConsentAccepted}
                      onChange={(e) => setPhotoConsentAccepted(e.target.checked)}
                      className="mt-0.5 rounded border-amber-400 text-[#174DAA]"
                    />
                    <span>
                      আমি সজ্ঞানে ও স্পষ্ট সম্মতিতে আমার (অথবা অভিভাবকের অনুমতিতে পাত্রীর) শালীন
                      ছবি প্রদর্শনের অনুমতি দিচ্ছি।
                    </span>
                  </label>
                )}
              </div>
            </div>
          </div>
        )}

        {/* STEP 8 */}
        {step === 8 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#102B59]">
              ধাপ ৮: গোপন অভিভাবক যোগাযোগ ও শরিয়াহ সম্মতি
            </h2>
            <p className="text-xs text-slate-600 bg-[#F4F6FA] p-3.5 rounded-xl border border-slate-200">
              এই ধাপের সকল তথ্য পৃথক প্রাইভেট ডেটাবেজে সংরক্ষিত থাকবে এবং কখনো পাবলিক সার্চে
              প্রকাশ হবে না। কেবল অ্যাডমিন যাচাই ও ক্রেডিট আনলকের মাধ্যমেই অভিভাবক যোগাযোগ
              পাওয়া যাবে।
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">
                  প্রার্থীর পূর্ণ নাম *
                </label>
                <input
                  type="text"
                  value={fullLegalName}
                  onChange={(e) => setFullLegalName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">
                  অভিভাবকের নাম *
                </label>
                <input
                  type="text"
                  value={guardianName}
                  onChange={(e) => setGuardianName(e.target.value)}
                  placeholder="পিতা / বড় ভাই / মামা"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">
                  অভিভাবকের সাথে সম্পর্ক *
                </label>
                <input
                  type="text"
                  value={guardianRelation}
                  onChange={(e) => setGuardianRelation(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">
                  অভিভাবকের মোবাইল নম্বর *
                </label>
                <input
                  type="tel"
                  value={guardianPhone}
                  onChange={(e) => setGuardianPhone(e.target.value)}
                  placeholder="017XXXXXXXX"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">
                  হোয়াটসঅ্যাপ নম্বর (ঐচ্ছিক)
                </label>
                <input
                  type="tel"
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  placeholder="88017XXXXXXXX"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">
                  এনআইডি শেষ ৪ সংখ্যা (শুধু অ্যাডমিন যাচাইয়ের জন্য)
                </label>
                <input
                  type="text"
                  maxLength={10}
                  value={nidLastFour}
                  onChange={(e) => setNidLastFour(e.target.value)}
                  placeholder="যেমন: 4829"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-mono"
                />
              </div>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-[#102B59] cursor-pointer">
              <input
                type="checkbox"
                checked={allowDirectWhatsapp}
                onChange={(e) => setAllowDirectWhatsapp(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-[#174DAA]"
              />
              <span>
                যারা আমার প্রোফাইল আনলক করবেন, তাদের সরাসরি আমার হোয়াটসঅ্যাপে যোগাযোগের অনুমতি
                দিচ্ছি (না দিলে অফিসিয়াল অ্যাডমিন হোয়াটসঅ্যাপ মাধ্যম ব্যবহৃত হবে)।
              </span>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">
                  বর্তমান পূর্ণ ঠিকানা *
                </label>
                <textarea
                  rows={2}
                  value={currentFullAddress}
                  onChange={(e) => setCurrentFullAddress(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">
                  স্থায়ী পূর্ণ ঠিকানা *
                </label>
                <textarea
                  rows={2}
                  value={permanentFullAddress}
                  onChange={(e) => setPermanentFullAddress(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#102B59] mb-1">
                অতিরিক্ত নোট (ঐচ্ছিক)
              </label>
              <input
                type="text"
                value={additionalNotes}
                onChange={(e) => setAdditionalNotes(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
              />
            </div>

            <div className="pt-3 border-t border-slate-100 space-y-2.5">
              <label className="flex items-start gap-2.5 text-xs text-[#102B59] cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentTruthful}
                  onChange={(e) => setConsentTruthful(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-[#174DAA]"
                />
                <span>
                  আমি আল্লাহর নামে অঙ্গীকার করছি যে আমার প্রদত্ত সকল তথ্য সত্য, আমার বয়স ১৮+
                  এবং অভিভাবকের সম্মতিতে এই বায়োডাটা জমা দিচ্ছি।
                </span>
              </label>
              <label className="flex items-start gap-2.5 text-xs text-[#102B59] cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentAntiHalala}
                  onChange={(e) => setConsentAntiHalala(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-[#174DAA]"
                />
                <span>
                  এই বায়োডাটা কোনো হিল্লা বা পূর্বপরিকল্পিত সাময়িক হালালা বিয়ের উদ্দেশ্যে নয়;
                  কেবল শরিয়াহসম্মত স্থায়ী নিকাহর উদ্দেশ্যে জমা দেওয়া হচ্ছে।
                </span>
              </label>
            </div>
          </div>
        )}

        {/* STEP 9: PREVIEW & SUBMIT */}
        {step === 9 && (
          <div className="space-y-5">
            <h2 className="text-lg font-bold text-[#102B59]">
              ধাপ ৯: সম্পূর্ণ বায়োডাটা প্রিভিউ ও চূড়ান্ত জমা
            </h2>
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
              জমা দেওয়ার পর আপনার বায়োডাটার স্ট্যাটাস হবে{' '}
              <strong>অপেক্ষমাণ (Pending Approval)</strong>। অ্যাডমিন যাচাই ও অনুমোদন না
              দেওয়া পর্যন্ত এটি পাবলিক তালিকায় দেখা যাবে না।
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-[#F4F6FA] p-5 rounded-xl border border-slate-200">
              <div>
                <span className="text-slate-500">নাম:</span>{' '}
                <strong className="text-[#102B59]">{displayName}</strong>
              </div>
              <div>
                <span className="text-slate-500">বয়স ও উচ্চতা:</span>{' '}
                <strong className="text-[#102B59]">
                  {computedAge} বছর · {height}
                </strong>
              </div>
              <div>
                <span className="text-slate-500">বৈবাহিক অবস্থা:</span>{' '}
                <strong className="text-[#102B59]">
                  {MARITAL_STATUS_LABELS[maritalStatus]}
                </strong>
              </div>
              <div>
                <span className="text-slate-500">জেলা:</span>{' '}
                <strong className="text-[#102B59]">
                  {district} (স্থায়ী: {permanentDistrict})
                </strong>
              </div>
              <div>
                <span className="text-slate-500">শিক্ষা:</span>{' '}
                <strong className="text-[#102B59]">{highestQualification}</strong>
              </div>
              <div>
                <span className="text-slate-500">পেশা:</span>{' '}
                <strong className="text-[#102B59]">{profession}</strong>
              </div>
              <div>
                <span className="text-slate-500">নামাজ:</span>{' '}
                <strong className="text-[#102B59]">{fiveDailyPrayers}</strong>
              </div>
              <div>
                <span className="text-slate-500">অভিভাবক (গোপন):</span>{' '}
                <strong className="text-[#102B59]">
                  {guardianName} ({guardianPhone})
                </strong>
              </div>
            </div>
          </div>
        )}

        {/* Footer Controls */}
        <div className="mt-8 pt-5 border-t border-slate-100 flex items-center justify-between">
          <button
            type="button"
            disabled={step === 1 || submitting}
            onClick={() => {
              setError(null);
              setStep((s) => Math.max(1, s - 1));
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>পূর্ববর্তী ধাপ</span>
          </button>

          {step < 9 ? (
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-[#174DAA] text-white text-xs font-semibold hover:bg-[#123B78]"
            >
              <span>পরবর্তী ধাপ</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmit}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#FFC928] text-[#102B59] text-sm font-bold hover:bg-[#FFD43B] disabled:opacity-60"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {submitting
                  ? 'জমা দেওয়া হচ্ছে...'
                  : editingProfile
                    ? 'আপডেট সংরক্ষণ করুন'
                    : 'অনুমোদনের জন্য বায়োডাটা জমা দিন'}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
