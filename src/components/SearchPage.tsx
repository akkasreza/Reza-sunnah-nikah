import React, { useMemo, useState } from 'react';
import { Filter, RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import {
  ALL_DISTRICTS,
  BANGLADESH_DIVISIONS,
  FAMILY_BACKGROUND_OPTIONS,
  GENERAL_EDUCATIONS,
  HEIGHT_OPTIONS,
  MADRASA_DEGREES,
  MARITAL_STATUS_LABELS,
  RELIGIOUS_PRACTICE_OPTIONS,
} from '../constants/bangladesh';
import { ProfileCard } from './ProfileCard';
import type {
  BiodataProfile,
  Gender,
  MaritalStatus,
  ProfileCategory,
  SearchFilters,
  WebsiteSettings,
} from '../types';

export const EMPTY_FILTERS: SearchFilters = {
  profileCode: '',
  gender: '',
  category: '',
  maritalStatus: '',
  ageMin: '18',
  ageMax: '60',
  height: '',
  division: '',
  district: '',
  upazila: '',
  educationMedium: '',
  madrasaDegree: '',
  generalEducation: '',
  profession: '',
  religiousPractice: '',
  familyBackground: '',
  preferredDistrict: '',
  verifiedOnly: false,
  favouritesOnly: false,
  sortBy: 'latest',
};

interface SearchPageProps {
  profiles: BiodataProfile[];
  loading: boolean;
  filters: SearchFilters;
  viewerProfile: BiodataProfile | null;
  favouriteIds: Set<string>;
  settings: WebsiteSettings;
  onChangeFilters: (next: SearchFilters) => void;
  onOpenProfile: (profile: BiodataProfile) => void;
  onToggleFavourite: (profile: BiodataProfile) => Promise<void>;
}

export const SearchPage: React.FC<SearchPageProps> = ({
  profiles,
  loading,
  filters,
  viewerProfile,
  favouriteIds,
  settings,
  onChangeFilters,
  onOpenProfile,
  onToggleFavourite,
}) => {
  const [showAdvanced, setShowAdvanced] = useState(true);

  const divisionDistricts = filters.division
    ? BANGLADESH_DIVISIONS[filters.division] || ALL_DISTRICTS
    : ALL_DISTRICTS;

  const update = <K extends keyof SearchFilters>(key: K, val: SearchFilters[K]) => {
    const next = { ...filters, [key]: val };
    if (key === 'division') {
      next.district = '';
    }
    onChangeFilters(next);
  };

  const filteredProfiles = useMemo(() => {
    const codeNeedle = filters.profileCode.trim().toLowerCase();
    const minAge = Number(filters.ageMin) || 18;
    const maxAge = Number(filters.ageMax) || 90;
    const profNeedle = filters.profession.trim().toLowerCase();
    const upazilaNeedle = filters.upazila.trim().toLowerCase();

    const matched = profiles.filter((p) => {
      if (codeNeedle && !p.profileCode.toLowerCase().includes(codeNeedle) && !p.displayName.toLowerCase().includes(codeNeedle)) {
        return false;
      }
      if (filters.gender && p.gender !== filters.gender) return false;
      if (filters.category === 'groom' && p.gender !== 'male') return false;
      if (filters.category === 'bride' && p.gender !== 'female') return false;
      if (filters.category === 'special' && p.maritalStatus === 'unmarried' && p.category !== 'special') {
        return false;
      }
      if (filters.maritalStatus && p.maritalStatus !== filters.maritalStatus) return false;
      if (p.age < minAge || p.age > maxAge) return false;
      if (filters.height && p.height !== filters.height) return false;
      if (filters.division && p.division !== filters.division) return false;
      if (filters.district && p.district !== filters.district && p.permanentDistrict !== filters.district) {
        return false;
      }
      if (upazilaNeedle && !(p.upazila || '').toLowerCase().includes(upazilaNeedle)) {
        return false;
      }
      if (filters.educationMedium && p.education?.medium !== filters.educationMedium) {
        return false;
      }
      if (filters.madrasaDegree && p.education?.madrasaDegree !== filters.madrasaDegree) {
        return false;
      }
      if (
        filters.generalEducation &&
        !(p.education?.generalEducation || '').includes(filters.generalEducation) &&
        !(p.education?.highestQualification || '').includes(filters.generalEducation)
      ) {
        return false;
      }
      if (profNeedle && !p.profession.toLowerCase().includes(profNeedle)) return false;
      if (
        filters.religiousPractice &&
        p.religiousInfo?.fiveDailyPrayers !== filters.religiousPractice
      ) {
        return false;
      }
      if (
        filters.familyBackground &&
        p.familyInfo?.familyBackground !== filters.familyBackground
      ) {
        return false;
      }
      if (
        filters.preferredDistrict &&
        p.expectations?.preferredDistrict !== filters.preferredDistrict
      ) {
        return false;
      }
      if (filters.verifiedOnly && !p.isVerified) return false;
      if (filters.favouritesOnly && !favouriteIds.has(p.id)) return false;
      return true;
    });

    return [...matched].sort((a, b) => {
      if (filters.sortBy === 'age_asc') return a.age - b.age;
      if (filters.sortBy === 'age_desc') return b.age - a.age;
      return (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0);
    });
  }, [profiles, filters, favouriteIds]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 lg:pb-12">
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-xs font-semibold text-[#174DAA] mb-1">অ্যাডভান্সড বায়োডাটা সার্চ</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#102B59]">
            পছন্দ ও যোগ্যতা অনুযায়ী জীবনসঙ্গী খুঁজুন
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Quick Category Segmented Tabs */}
          <div className="inline-flex items-center p-1 rounded-xl bg-white border border-slate-200">
            {(
              [
                { id: '', label: 'সব' },
                { id: 'groom', label: 'পাত্র' },
                { id: 'bride', label: 'পাত্রী' },
                { id: 'special', label: 'বিশেষ বিবাহ' },
              ] as { id: '' | ProfileCategory; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() =>
                  onChangeFilters({
                    ...filters,
                    category: tab.id,
                    gender:
                      tab.id === 'groom' ? 'male' : tab.id === 'bride' ? 'female' : '',
                  })
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  filters.category === tab.id
                    ? 'bg-[#174DAA] text-white'
                    : 'text-slate-600 hover:text-[#102B59]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-[#102B59] hover:border-[#174DAA]"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{showAdvanced ? 'ফিল্টার লুকান' : 'সব ফিল্টার দেখুন'}</span>
          </button>
        </div>
      </div>

      {/* Filter Panel */}
      {showAdvanced && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 mb-7">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Profile ID Search */}
            <div>
              <label className="block text-xs font-semibold text-[#102B59] mb-1">
                প্রোফাইল আইডি বা নাম
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={filters.profileCode}
                  onChange={(e) => update('profileCode', e.target.value)}
                  placeholder="RSN-10001"
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm font-mono focus:outline-none focus:border-[#174DAA]"
                />
              </div>
            </div>

            {/* Gender */}
            <div>
              <label className="block text-xs font-semibold text-[#102B59] mb-1">লিঙ্গ</label>
              <select
                value={filters.gender}
                onChange={(e) => update('gender', e.target.value as '' | Gender)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:border-[#174DAA]"
              >
                <option value="">সকল</option>
                <option value="male">পাত্র (পুরুষ)</option>
                <option value="female">পাত্রী (নারী)</option>
              </select>
            </div>

            {/* Marital Status */}
            <div>
              <label className="block text-xs font-semibold text-[#102B59] mb-1">
                বৈবাহিক অবস্থা
              </label>
              <select
                value={filters.maritalStatus}
                onChange={(e) =>
                  update('maritalStatus', e.target.value as '' | MaritalStatus)
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:border-[#174DAA]"
              >
                <option value="">সকল অবস্থা</option>
                {Object.entries(MARITAL_STATUS_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            {/* Age Range */}
            <div>
              <label className="block text-xs font-semibold text-[#102B59] mb-1">
                বয়সের সীমা (১৮+)
              </label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min={18}
                  max={85}
                  value={filters.ageMin}
                  onChange={(e) => update('ageMin', e.target.value)}
                  placeholder="১৮"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono tabular-nums focus:outline-none focus:border-[#174DAA]"
                />
                <input
                  type="number"
                  min={18}
                  max={85}
                  value={filters.ageMax}
                  onChange={(e) => update('ageMax', e.target.value)}
                  placeholder="৬০"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono tabular-nums focus:outline-none focus:border-[#174DAA]"
                />
              </div>
            </div>

            {/* Height */}
            <div>
              <label className="block text-xs font-semibold text-[#102B59] mb-1">উচ্চতা</label>
              <select
                value={filters.height}
                onChange={(e) => update('height', e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:border-[#174DAA]"
              >
                <option value="">যেকোনো উচ্চতা</option>
                {HEIGHT_OPTIONS.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </div>

            {/* Division */}
            <div>
              <label className="block text-xs font-semibold text-[#102B59] mb-1">বিভাগ</label>
              <select
                value={filters.division}
                onChange={(e) => update('division', e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:border-[#174DAA]"
              >
                <option value="">সকল বিভাগ</option>
                {Object.keys(BANGLADESH_DIVISIONS).map((div) => (
                  <option key={div} value={div}>
                    {div}
                  </option>
                ))}
              </select>
            </div>

            {/* District */}
            <div>
              <label className="block text-xs font-semibold text-[#102B59] mb-1">জেলা</label>
              <select
                value={filters.district}
                onChange={(e) => update('district', e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:border-[#174DAA]"
              >
                <option value="">সকল জেলা</option>
                {divisionDistricts.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            {/* Upazila */}
            <div>
              <label className="block text-xs font-semibold text-[#102B59] mb-1">উপজেলা</label>
              <input
                type="text"
                value={filters.upazila}
                onChange={(e) => update('upazila', e.target.value)}
                placeholder="উপজেলার নাম"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#174DAA]"
              />
            </div>

            {/* Education Medium */}
            <div>
              <label className="block text-xs font-semibold text-[#102B59] mb-1">
                শিক্ষা মাধ্যম
              </label>
              <select
                value={filters.educationMedium}
                onChange={(e) =>
                  update(
                    'educationMedium',
                    e.target.value as '' | 'general' | 'madrasa' | 'both'
                  )
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:border-[#174DAA]"
              >
                <option value="">যেকোনো মাধ্যম</option>
                <option value="general">জেনারেল শিক্ষা</option>
                <option value="madrasa">মাদ্রাসা শিক্ষা</option>
                <option value="both">জেনারেল ও মাদ্রাসা উভয়</option>
              </select>
            </div>

            {/* Madrasa Education */}
            <div>
              <label className="block text-xs font-semibold text-[#102B59] mb-1">
                মাদ্রাসা ডিগ্রি
              </label>
              <select
                value={filters.madrasaDegree}
                onChange={(e) => update('madrasaDegree', e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:border-[#174DAA]"
              >
                <option value="">যেকোনো</option>
                {MADRASA_DEGREES.filter((m) => m !== 'প্রযোজ্য নয়').map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            {/* General Education */}
            <div>
              <label className="block text-xs font-semibold text-[#102B59] mb-1">
                জেনারেল শিক্ষা
              </label>
              <select
                value={filters.generalEducation}
                onChange={(e) => update('generalEducation', e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:border-[#174DAA]"
              >
                <option value="">যেকোনো</option>
                {GENERAL_EDUCATIONS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>

            {/* Profession */}
            <div>
              <label className="block text-xs font-semibold text-[#102B59] mb-1">পেশা</label>
              <input
                type="text"
                value={filters.profession}
                onChange={(e) => update('profession', e.target.value)}
                placeholder="যেমন: শিক্ষক, ডাক্তার, প্রকৌশলী"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#174DAA]"
              />
            </div>

            {/* Religious Practice */}
            <div>
              <label className="block text-xs font-semibold text-[#102B59] mb-1">
                দ্বীনি অনুশীলন
              </label>
              <select
                value={filters.religiousPractice}
                onChange={(e) => update('religiousPractice', e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:border-[#174DAA]"
              >
                <option value="">যেকোনো</option>
                {RELIGIOUS_PRACTICE_OPTIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            {/* Family Background */}
            <div>
              <label className="block text-xs font-semibold text-[#102B59] mb-1">
                পারিবারিক পটভূমি
              </label>
              <select
                value={filters.familyBackground}
                onChange={(e) => update('familyBackground', e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:border-[#174DAA]"
              >
                <option value="">যেকোনো</option>
                {FAMILY_BACKGROUND_OPTIONS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>

            {/* Preferred District */}
            <div>
              <label className="block text-xs font-semibold text-[#102B59] mb-1">
                প্রত্যাশিত জেলা
              </label>
              <select
                value={filters.preferredDistrict}
                onChange={(e) => update('preferredDistrict', e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:border-[#174DAA]"
              >
                <option value="">যেকোনো জেলা</option>
                {ALL_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            {/* Sort By */}
            <div>
              <label className="block text-xs font-semibold text-[#102B59] mb-1">সাজান</label>
              <select
                value={filters.sortBy}
                onChange={(e) =>
                  update('sortBy', e.target.value as SearchFilters['sortBy'])
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:border-[#174DAA]"
              >
                <option value="latest">সর্বশেষ যুক্ত</option>
                <option value="age_asc">বয়স (কম থেকে বেশি)</option>
                <option value="age_desc">বয়স (বেশি থেকে কম)</option>
              </select>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-[#102B59]">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={filters.verifiedOnly}
                  onChange={(e) => update('verifiedOnly', e.target.checked)}
                  className="rounded border-slate-300 text-[#174DAA] focus:ring-[#174DAA]"
                />
                <span>শুধু যাচাইকৃত (Verified) প্রোফাইল</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={filters.favouritesOnly}
                  onChange={(e) => update('favouritesOnly', e.target.checked)}
                  className="rounded border-slate-300 text-[#174DAA] focus:ring-[#174DAA]"
                />
                <span>শুধু আমার ফেভারিট প্রোফাইল</span>
              </label>
            </div>

            <button
              type="button"
              onClick={() => onChangeFilters(EMPTY_FILTERS)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#174DAA]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>ফিল্টার রিসেট করুন</span>
            </button>
          </div>
        </div>
      )}

      {/* Results Header */}
      <div className="flex items-center justify-between mb-5 text-sm text-slate-600">
        <span>
          মোট <strong className="font-mono tabular-nums text-[#102B59]">{filteredProfiles.length}</strong> টি
          অনুমোদিত বায়োডাটা পাওয়া গেছে
        </span>
      </div>

      {/* Results Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-96 bg-white rounded-2xl border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : filteredProfiles.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <Filter className="w-9 h-9 text-slate-400 mx-auto mb-3" />
          <h3 className="text-base font-bold text-[#102B59]">
            এই ফিল্টারে কোনো বায়োডাটা পাওয়া যায়নি
          </h3>
          <p className="mt-1.5 text-xs text-slate-500">
            ফিল্টারগুলো কিছুটা শিথিল করুন অথবা রিসেট করে সকল অনুমোদিত প্রোফাইল দেখুন।
          </p>
          <button
            type="button"
            onClick={() => onChangeFilters(EMPTY_FILTERS)}
            className="mt-4 px-4 py-2 rounded-xl bg-[#174DAA] text-white text-xs font-semibold hover:bg-[#123B78]"
          >
            সব ফিল্টার রিসেট করুন
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProfiles.map((p) => (
            <ProfileCard
              key={p.id}
              profile={p}
              viewerProfile={viewerProfile}
              isFavourite={favouriteIds.has(p.id)}
              officialWhatsapp={settings.officialWhatsapp}
              onOpenProfile={onOpenProfile}
              onToggleFavourite={onToggleFavourite}
            />
          ))}
        </div>
      )}
    </div>
  );
};
