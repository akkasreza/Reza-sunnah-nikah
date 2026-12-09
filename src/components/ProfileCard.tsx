import React, { useState } from 'react';
import {
  BadgeCheck,
  Briefcase,
  GraduationCap,
  Heart,
  MapPin,
  MessageCircle,
  Ruler,
} from 'lucide-react';
import { DefaultAvatar } from './DefaultAvatar';
import { MARITAL_STATUS_LABELS } from '../constants/bangladesh';
import { buildWhatsappContactUrl, calculatePreferenceMatch } from '../lib/matching';
import type { BiodataProfile } from '../types';

interface ProfileCardProps {
  profile: BiodataProfile;
  viewerProfile?: BiodataProfile | null;
  isFavourite: boolean;
  officialWhatsapp: string;
  onOpenProfile: (profile: BiodataProfile) => void;
  onToggleFavourite: (profile: BiodataProfile) => Promise<void>;
}

export const ProfileCard: React.FC<ProfileCardProps> = ({
  profile,
  viewerProfile = null,
  isFavourite,
  officialWhatsapp,
  onOpenProfile,
  onToggleFavourite,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [favBusy, setFavBusy] = useState(false);

  const canShowUploadedPhoto =
    Boolean(profile.photoUrl) &&
    profile.showPhotoPublicly &&
    profile.photoConsentAccepted &&
    !imgFailed;

  const matchResult = calculatePreferenceMatch(viewerProfile, profile);
  const wa = buildWhatsappContactUrl(profile.profileCode, officialWhatsapp, null);

  const handleFav = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setFavBusy(true);
    try {
      await onToggleFavourite(profile);
    } finally {
      setFavBusy(false);
    }
  };

  return (
    <article className="group bg-white rounded-2xl border border-slate-200/90 overflow-hidden flex flex-col hover:border-[#174DAA]/40 hover:shadow-md transition-all duration-200">
      {/* Top Visual Slot */}
      <div
        onClick={() => onOpenProfile(profile)}
        className="relative h-52 w-full cursor-pointer overflow-hidden bg-[#102B59]"
      >
        {canShowUploadedPhoto ? (
          <img
            src={profile.photoUrl}
            alt={`${profile.profileCode} বায়োডাটা`}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
          />
        ) : (
          <DefaultAvatar gender={profile.gender} profileCode={profile.profileCode} />
        )}

        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#102B59]/85 via-[#102B59]/30 to-transparent pointer-events-none" />

        <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
          <span className="font-mono text-xs font-semibold tracking-wide text-white bg-[#102B59]/80 backdrop-blur-xs px-2.5 py-1 rounded-md">
            {profile.profileCode}
          </span>
          <button
            type="button"
            disabled={favBusy}
            onClick={handleFav}
            aria-label={isFavourite ? 'ফেভারিট থেকে সরান' : 'ফেভারিটে যোগ করুন'}
            className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
              isFavourite
                ? 'bg-[#FFC928] text-[#102B59]'
                : 'bg-white/90 text-slate-600 hover:text-[#174DAA]'
            }`}
          >
            <Heart className={`w-4 h-4 ${isFavourite ? 'fill-[#102B59]' : ''}`} />
          </button>
        </div>

        <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2 text-white">
          <div className="min-w-0">
            <h3 className="text-base font-bold truncate leading-snug">
              {profile.displayName}
            </h3>
            <p className="text-xs text-slate-200 truncate">
              {MARITAL_STATUS_LABELS[profile.maritalStatus]} · {profile.age} বছর
            </p>
          </div>
          {profile.isVerified && (
            <span
              title="অ্যাডমিন যাচাইকৃত প্রোফাইল"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#FFC928] shrink-0"
            >
              <BadgeCheck className="w-4 h-4" />
              <span>যাচাইকৃত</span>
            </span>
          )}
        </div>
      </div>

      {/* Body Information (Clean unboxed metadata) */}
      <div className="p-5 flex-1 flex flex-col">
        <div className="flex items-center justify-between text-xs text-slate-500 pb-3 border-b border-slate-100">
          <span className="inline-flex items-center gap-1.5 truncate">
            <MapPin className="w-3.5 h-3.5 text-[#174DAA] shrink-0" />
            <span className="truncate">{profile.district}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 shrink-0 font-medium text-[#102B59]">
            <Ruler className="w-3.5 h-3.5 text-[#174DAA]" />
            <span>{profile.height}</span>
          </span>
        </div>

        <dl className="mt-3 space-y-2 text-sm text-slate-700">
          <div className="flex items-start gap-2">
            <GraduationCap className="w-4 h-4 text-[#174DAA] shrink-0 mt-0.5" />
            <dd className="line-clamp-1 font-medium text-[#102B59]">
              {profile.education?.highestQualification ||
                profile.education?.madrasaDegree ||
                profile.education?.generalEducation ||
                'উল্লেখ নেই'}
            </dd>
          </div>
          <div className="flex items-start gap-2">
            <Briefcase className="w-4 h-4 text-[#174DAA] shrink-0 mt-0.5" />
            <dd className="line-clamp-1">{profile.profession}</dd>
          </div>
        </dl>

        <p className="mt-3 text-xs text-slate-600 leading-relaxed line-clamp-2 flex-1">
          {profile.shortIntro}
        </p>

        {matchResult && (
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">পছন্দের সামঞ্জস্য</span>
            <span className="font-mono font-bold tabular-nums text-[#174DAA]">
              {matchResult.score}% Preference Match
            </span>
          </div>
        )}

        {/* Action Row: 3 Required Actions */}
        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenProfile(profile)}
            className="flex-1 py-2.5 px-3 rounded-xl bg-[#174DAA] text-white text-xs font-semibold hover:bg-[#123B78] transition-colors whitespace-nowrap"
          >
            বিস্তারিত জানুন
          </button>
          <a
            href={wa.url}
            target="_blank"
            rel="noopener noreferrer"
            title="অফিসিয়াল হোয়াটসঅ্যাপে যোগাযোগ করুন"
            className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-emerald-600/30 bg-emerald-50/60 text-emerald-800 text-xs font-semibold hover:bg-emerald-100/70 transition-colors whitespace-nowrap shrink-0"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>WhatsApp</span>
          </a>
        </div>
      </div>
    </article>
  );
};
