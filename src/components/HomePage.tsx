import React, { useState } from 'react';
import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  Check,
  ChevronDown,
  FileText,
  Lock,
  MessageCircle,
  Search,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
import {
  ALL_DISTRICTS,
  FAQ_ITEMS,
  MARITAL_STATUS_LABELS,
  SPECIAL_MARRIAGE_STATUSES,
} from '../constants/bangladesh';
import { buildWhatsappContactUrl } from '../lib/matching';
import { ProfileCard } from './ProfileCard';
import type {
  AppView,
  BiodataProfile,
  Gender,
  MaritalStatus,
  SearchFilters,
  SubscriptionPlan,
  WebsiteSettings,
} from '../types';

const HERO_IMG = '/src/assets/images/hero_islamic_architecture_1796733099661.jpg';
const GUIDANCE_IMG = '/src/assets/images/guidance_quran_calligraphy_1796733097493.jpg';
const MAJLIS_IMG = '/src/assets/images/family_hospitality_majlis_1796733097701.jpg';
const KEEPSAKE_IMG = '/src/assets/images/nikah_ring_keepsake_1796733103319.jpg';

interface HomePageProps {
  profiles: BiodataProfile[];
  featuredProfiles: BiodataProfile[];
  loadingProfiles: boolean;
  viewerProfile: BiodataProfile | null;
  favouriteIds: Set<string>;
  subscriptionPlans: SubscriptionPlan[];
  settings: WebsiteSettings;
  onNavigate: (view: AppView) => void;
  onQuickSearch: (partial: Partial<SearchFilters>) => void;
  onOpenProfile: (profile: BiodataProfile) => void;
  onToggleFavourite: (profile: BiodataProfile) => Promise<void>;
  onSelectPlan: (plan: SubscriptionPlan) => void;
  cmsBanners?: Array<{id:string;title:string;subtitle?:string;imageUrl?:string;buttonText?:string;buttonUrl?:string;placement?:string}>;
  cmsSections?: Array<{id:string;sectionKey?:string;title:string;subtitle?:string;body?:string;imageUrl?:string;ctaText?:string;ctaUrl?:string}>;
  cmsFaqs?: Array<{id:string;question:string;answer:string}>;
}

export const HomePage: React.FC<HomePageProps> = ({
  profiles,
  featuredProfiles,
  loadingProfiles,
  viewerProfile,
  favouriteIds,
  subscriptionPlans,
  settings,
  onNavigate,
  onQuickSearch,
  onOpenProfile,
  onToggleFavourite,
  onSelectPlan,
  cmsBanners = [],
  cmsSections = [],
  cmsFaqs = [],
}) => {
  const [quickGender, setQuickGender] = useState<'' | Gender>('');
  const [quickMarital, setQuickMarital] = useState<'' | MaritalStatus>('');
  const [quickDistrict, setQuickDistrict] = useState('');
  const [quickAgeMin, setQuickAgeMin] = useState('18');
  const [quickAgeMax, setQuickAgeMax] = useState('40');
  const [quickCode, setQuickCode] = useState('');
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const recentProfiles = profiles.slice(0, 6);
  const verifiedProfiles = profiles.filter((p) => p.isVerified).slice(0, 3);
  const groomCount = profiles.filter((p) => p.gender === 'male').length;
  const brideCount = profiles.filter((p) => p.gender === 'female').length;
  const specialCount = profiles.filter((p) => p.maritalStatus !== 'unmarried').length;

  const waSupport = buildWhatsappContactUrl('GENERAL-INQUIRY', settings.officialWhatsapp, null);

  const handleQuickSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onQuickSearch({
      gender: quickGender,
      maritalStatus: quickMarital,
      district: quickDistrict,
      ageMin: quickAgeMin,
      ageMax: quickAgeMax,
      profileCode: quickCode.trim(),
    });
  };

  const faqs = cmsFaqs.length ? cmsFaqs.map(item=>({q:item.question,a:item.answer,id:item.id})) : FAQ_ITEMS;
  return (
    <div className="bg-[#F4F6FA]">
      {cmsSections.length > 0 && <div className="max-w-7xl mx-auto px-4 pt-6 space-y-4">{cmsSections.map(sec=><section key={sec.id} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"><h2 className="text-lg font-bold text-[#102B59]">{sec.title}</h2>{sec.subtitle&&<p className="mt-1 text-xs font-semibold text-[#174DAA]">{sec.subtitle}</p>}{sec.body&&<p className="mt-2 text-sm text-slate-600 leading-7 whitespace-pre-line">{sec.body}</p>}</section>)}</div>}
      {cmsBanners.filter(b=>b.placement==='top' || b.placement==='hero').slice(0,1).map(b=><section key={b.id} className="bg-[#FFC928] text-[#102B59] px-4 py-3 text-center">{b.imageUrl && <img src={b.imageUrl} alt="" className="mx-auto mb-2 max-h-24 rounded-lg object-contain"/>}<p className="font-bold text-sm">{b.title}</p>{b.subtitle&&<p className="text-xs mt-1">{b.subtitle}</p>}{b.buttonText&&b.buttonUrl&&<a href={b.buttonUrl} className="inline-block mt-2 rounded-lg bg-[#102B59] px-3 py-1.5 text-xs font-bold text-white">{b.buttonText}</a>}</section>)}
      {/* 1. HERO SECTION */}
      <section className="relative bg-[#102B59] text-white overflow-hidden">
        <div className="absolute inset-0">
          <img
            src={HERO_IMG}
            alt="রেজা সুন্নাহ নিকাহ — ইসলামিক স্থাপত্য ও পারিবারিক মর্যাদা"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover opacity-45"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#102B59]/95 via-[#123B78]/82 to-[#102B59]/65" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
          <div className="max-w-3xl">
            <p className="text-sm font-semibold text-[#FFC928] tracking-wide mb-3">
              রেজা সুন্নাহ নিকাহ · {settings.tagline}
            </p>
            <h1
              className="font-bold tracking-tight text-white text-balance leading-[1.15]"
              style={{ fontSize: 'clamp(2.25rem, 4.2vw, 3.6rem)' }}
            >
              আপনার পছন্দের জীবনসঙ্গী খুঁজুন
            </h1>
            <p className="mt-5 text-base sm:text-lg text-slate-200 leading-relaxed max-w-2xl">
              দ্বীনি মূল্যবোধ, পারিবারিক সম্মান ও পারস্পরিক পছন্দের ভিত্তিতে বিবাহের উপযুক্ত
              জীবনসঙ্গী খুঁজে নিন।
            </p>

            {/* Primary Hero Action Buttons */}
            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => onQuickSearch({ gender: 'male', category: 'groom' })}
                className="px-6 py-3 rounded-xl bg-[#FFC928] text-[#102B59] font-bold text-sm hover:bg-[#FFD43B] transition-colors whitespace-nowrap"
              >
                পাত্র খুঁজুন
              </button>
              <button
                type="button"
                onClick={() => onQuickSearch({ gender: 'female', category: 'bride' })}
                className="px-6 py-3 rounded-xl bg-white text-[#102B59] font-bold text-sm hover:bg-slate-100 transition-colors whitespace-nowrap"
              >
                পাত্রী খুঁজুন
              </button>
              <button
                type="button"
                onClick={() => onNavigate('submit')}
                className="px-6 py-3 rounded-xl border border-white/35 text-white font-semibold text-sm hover:bg-white/10 transition-colors whitespace-nowrap"
              >
                বায়োডাটা জমা দিন
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 2. MAIN SEARCH PANEL */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-8 relative z-10">
        <form
          onSubmit={handleQuickSearchSubmit}
          className="bg-white rounded-2xl border border-slate-200/90 shadow-lg p-5 sm:p-6"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3.5 items-end">
            <div>
              <label className="block text-xs font-semibold text-[#102B59] mb-1.5">
                আমি খুঁজছি
              </label>
              <select
                value={quickGender}
                onChange={(e) => setQuickGender(e.target.value as '' | Gender)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:border-[#174DAA]"
              >
                <option value="">সকল বায়োডাটা</option>
                <option value="male">পাত্র (পুরুষ)</option>
                <option value="female">পাত্রী (নারী)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#102B59] mb-1.5">
                বৈবাহিক অবস্থা
              </label>
              <select
                value={quickMarital}
                onChange={(e) => setQuickMarital(e.target.value as '' | MaritalStatus)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:border-[#174DAA]"
              >
                <option value="">সকল অবস্থা</option>
                {Object.entries(MARITAL_STATUS_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#102B59] mb-1.5">
                জেলা
              </label>
              <select
                value={quickDistrict}
                onChange={(e) => setQuickDistrict(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:border-[#174DAA]"
              >
                <option value="">সকল জেলা</option>
                {ALL_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#102B59] mb-1.5">
                বয়স (থেকে — পর্যন্ত)
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="number"
                  min={18}
                  max={80}
                  value={quickAgeMin}
                  onChange={(e) => setQuickAgeMin(e.target.value)}
                  className="w-full px-2.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono tabular-nums focus:outline-none focus:border-[#174DAA]"
                  aria-label="সর্বনিম্ন বয়স"
                />
                <input
                  type="number"
                  min={18}
                  max={80}
                  value={quickAgeMax}
                  onChange={(e) => setQuickAgeMax(e.target.value)}
                  className="w-full px-2.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono tabular-nums focus:outline-none focus:border-[#174DAA]"
                  aria-label="সর্বোচ্চ বয়স"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#102B59] mb-1.5">
                বায়োডাটা নং (ঐচ্ছিক)
              </label>
              <input
                type="text"
                value={quickCode}
                onChange={(e) => setQuickCode(e.target.value)}
                placeholder="RSN-10001"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-mono focus:outline-none focus:border-[#174DAA]"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 px-5 rounded-xl bg-[#174DAA] text-white font-semibold text-sm hover:bg-[#123B78] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <Search className="w-4 h-4" />
              <span>খুঁজুন</span>
            </button>
          </div>
        </form>
      </section>

      {/* 3. THREE MAIN CATEGORIES: FIND GROOM / FIND BRIDE / SPECIAL MARRIAGE SERVICES */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold text-[#174DAA] mb-1">প্রধান বিভাগসমূহ</p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#102B59] text-balance">
              পাত্র, পাত্রী ও বিশেষ বিবাহ সেবা
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('search')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#174DAA] hover:text-[#102B59] whitespace-nowrap"
          >
            <span>অ্যাডভান্সড সার্চ দেখুন</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* A. Find Groom */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-semibold text-[#174DAA]">বিভাগ ০১</span>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  {groomCount} টি অনুমোদিত বায়োডাটা
                </span>
              </div>
              <h3 className="text-xl font-bold text-[#102B59]">পাত্র খুঁজুন</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                দ্বীনদার, শিক্ষিত ও কর্মজীবী পাত্রদের যাচাইকৃত বায়োডাটা—মাদ্রাসা ও জেনারেল শিক্ষা,
                পেশা ও জেলা অনুযায়ী সহজে খুঁজুন।
              </p>
            </div>
            <button
              type="button"
              onClick={() => onQuickSearch({ gender: 'male', category: 'groom' })}
              className="mt-6 w-full py-2.5 px-4 rounded-xl bg-[#F4F6FA] text-[#102B59] font-semibold text-sm hover:bg-[#174DAA] hover:text-white transition-colors flex items-center justify-center gap-2"
            >
              <span>সকল পাত্রের বায়োডাটা দেখুন</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* B. Find Bride */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-semibold text-[#174DAA]">বিভাগ ০২</span>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  {brideCount} টি অনুমোদিত বায়োডাটা
                </span>
              </div>
              <h3 className="text-xl font-bold text-[#102B59]">পাত্রী খুঁজুন</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                পূর্ণ পর্দাশীলতা ও গোপনীয়তা বজায় রেখে পাত্রীদের শিক্ষাজীবন, পারিবারিক মূল্যবোধ ও
                দ্বীনি পরিবেশ জেনে অভিভাবকের সাথে যোগাযোগ করুন।
              </p>
            </div>
            <button
              type="button"
              onClick={() => onQuickSearch({ gender: 'female', category: 'bride' })}
              className="mt-6 w-full py-2.5 px-4 rounded-xl bg-[#F4F6FA] text-[#102B59] font-semibold text-sm hover:bg-[#174DAA] hover:text-white transition-colors flex items-center justify-center gap-2"
            >
              <span>সকল পাত্রীর বায়োডাটা দেখুন</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* C. Special Marriage Services */}
          <div className="bg-[#102B59] text-white rounded-2xl p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-semibold text-[#FFC928]">বিভাগ ০৩</span>
                <span className="text-xs font-mono tabular-nums text-slate-300">
                  {specialCount} টি বিশেষ বায়োডাটা
                </span>
              </div>
              <h3 className="text-xl font-bold text-white">বিশেষ বিবাহ সেবা</h3>
              <p className="mt-2 text-sm text-slate-200 leading-relaxed">
                তালাকপ্রাপ্ত, বিধবা, বিপত্নীক এবং শরিয়াহসম্মত দ্বিতীয় বা একাধিক বিবাহে আগ্রহীদের
                জন্য স্বতন্ত্র, সম্মানজনক ও নিরাপদ বিভাগ।
              </p>
            </div>
            <button
              type="button"
              onClick={() => onQuickSearch({ category: 'special' })}
              className="mt-6 w-full py-2.5 px-4 rounded-xl bg-[#FFC928] text-[#102B59] font-bold text-sm hover:bg-[#FFD43B] transition-colors flex items-center justify-center gap-2"
            >
              <span>বিশেষ বিবাহ তালিকা দেখুন</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 6 Special Marriage Sub-categories + Shariah Hilla Prohibition Banner */}
        <div
          id="special-services"
          className="mt-8 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {SPECIAL_MARRIAGE_STATUSES.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => onQuickSearch({ maritalStatus: item.value })}
                className="text-left p-4 rounded-xl border border-slate-200/80 hover:border-[#174DAA] hover:bg-[#F4F6FA]/60 transition-all group"
              >
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-[#102B59] group-hover:text-[#174DAA]">
                    {item.label}
                  </h4>
                  <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#174DAA] shrink-0" />
                </div>
                <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">{item.desc}</p>
              </button>
            ))}
          </div>

          <div className="mt-6 pt-5 border-t border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="text-xs text-slate-600 leading-relaxed max-w-3xl">
              <span className="font-bold text-[#102B59]">শরিয়াহ নীতিমালা: </span>
              রেজা সুন্নাহ নিকাহ-এ হিল্লা বা পূর্বপরিকল্পিত সাময়িক হালালা বিয়ের কোনো ব্যবস্থা বা
              মধ্যস্থতা করা হয় না। তালাক ও ইদ্দত-সংক্রান্ত শরিয়াহ নির্দেশনা জানতে যোগ্য আলেমের
              পরামর্শ নিন।
            </div>
            <button
              type="button"
              onClick={() => onNavigate('guidance')}
              className="px-4 py-2 rounded-lg border border-[#174DAA]/30 text-[#174DAA] text-xs font-semibold hover:bg-[#174DAA] hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              আলেমের শরিয়াহ নির্দেশনা
            </button>
          </div>
        </div>
      </section>

      {/* 4. RECENTLY ADDED PROFILES */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
          <div>
            <p className="text-xs font-semibold text-[#174DAA] mb-1">সাম্প্রতিক বায়োডাটা</p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#102B59]">
              নতুন যুক্ত হওয়া অনুমোদিত প্রোফাইল
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('search')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#174DAA] hover:text-[#102B59]"
          >
            <span>সকল প্রোফাইল দেখুন</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {loadingProfiles ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="bg-white rounded-2xl border border-slate-200 h-96 animate-pulse"
              />
            ))}
          </div>
        ) : recentProfiles.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
            <Users className="w-10 h-10 text-[#174DAA]/60 mx-auto mb-3" />
            <h3 className="text-lg font-bold text-[#102B59]">
              এখনও কোনো অনুমোদিত বায়োডাটা প্রকাশিত হয়নি
            </h3>
            <p className="mt-2 text-sm text-slate-600 max-w-md mx-auto">
              কোনো ভুয়া বা ডেমো ডেটা প্রদর্শন করা হয় না। প্রথম যাচাইকৃত বায়োডাটা জমা দিন অথবা
              অ্যাডমিন প্যানেল থেকে অপেক্ষমাণ বায়োডাটা অনুমোদন করুন।
            </p>
            <button
              type="button"
              onClick={() => onNavigate('submit')}
              className="mt-5 px-5 py-2.5 rounded-xl bg-[#174DAA] text-white text-sm font-semibold hover:bg-[#123B78] transition-colors"
            >
              আপনার বায়োডাটা জমা দিন
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {recentProfiles.map((p) => (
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
      </section>

      {/* 5. ADMIN FEATURED PROFILES */}
      {featuredProfiles.length > 0 && (
        <section className="bg-[#102B59] py-14">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="mb-7">
              <p className="text-xs font-semibold text-[#FFC928] mb-1">বিশেষভাবে নির্বাচিত</p>
              <h2 className="text-2xl sm:text-3xl font-bold text-white">Featured Profiles</h2>
              <p className="text-xs text-blue-100 mt-2">অ্যাডমিন কর্তৃক নির্বাচিত অনুমোদিত বায়োডাটা</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {featuredProfiles.slice(0, 6).map(p => (
                <ProfileCard key={p.id} profile={p} viewerProfile={viewerProfile} isFavourite={favouriteIds.has(p.id)} officialWhatsapp={settings.officialWhatsapp} onOpenProfile={onOpenProfile} onToggleFavourite={onToggleFavourite}/>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 6. VERIFIED PROFILES SPOTLIGHT */}
      {verifiedProfiles.length > 0 && (
        <section className="bg-white border-y border-slate-200/80 py-14">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
              <div>
                <p className="text-xs font-semibold text-[#174DAA] mb-1">
                  অ্যাডমিন ভেরিফিকেশন সীল
                </p>
                <h2 className="text-2xl sm:text-3xl font-bold text-[#102B59]">
                  যাচাইকৃত (Verified) বায়োডাটা
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onQuickSearch({ verifiedOnly: true })}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#174DAA] hover:text-[#102B59]"
              >
                <span>শুধু যাচাইকৃত প্রোফাইল দেখুন</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {verifiedProfiles.map((p) => (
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
          </div>
        </section>
      )}

      {/* 6. HOW IT WORKS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="max-w-2xl mb-10">
          <p className="text-xs font-semibold text-[#174DAA] mb-1">কার্যপদ্ধতি</p>
          <h2 className="text-2xl sm:text-3xl font-bold text-[#102B59] text-balance">
            কীভাবে রেজা সুন্নাহ নিকাহ কাজ করে
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              step: '০১',
              title: 'নিরাপদ অ্যাকাউন্ট ও বায়োডাটা',
              desc: 'ভেরিফাইড অ্যাকাউন্ট খুলে ৯ ধাপের বিস্তারিত ফর্মে ব্যক্তিগত, শিক্ষা, দ্বীনদারী ও পারিবারিক তথ্য জমা দিন।',
              icon: FileText,
            },
            {
              step: '০২',
              title: 'অ্যাডমিন যাচাই ও অনুমোদন',
              desc: 'আমাদের মডারেটর টিম বয়স (১৮+), তথ্যের সত্যতা ও শরিয়াহ নীতিমালা যাচাই করে প্রোফাইল অনুমোদন করেন।',
              icon: BadgeCheck,
            },
            {
              step: '০৩',
              title: 'পছন্দমতো খুঁজুন ও ম্যাচ দেখুন',
              desc: '১৬টি অ্যাডভান্সড ফিল্টার ও প্রেফারেন্স ম্যাচিং ব্যবহার করে উপযুক্ত পাত্রপাত্রী নির্বাচন করুন।',
              icon: Search,
            },
            {
              step: '০৪',
              title: 'নিরাপদ আনলক ও অভিভাবক যোগাযোগ',
              desc: 'ওয়ালেট ক্রেডিট বা মেম্বারশিপ দিয়ে অভিভাবকের যোগাযোগ তথ্য আনলক করুন ও পারিবারিকভাবে অগ্রসর হোন।',
              icon: Lock,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <span className="font-mono text-2xl font-bold text-[#FFC928] tabular-nums">
                      {item.step}
                    </span>
                    <div className="w-10 h-10 rounded-xl bg-[#F4F6FA] text-[#174DAA] flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                  </div>
                  <h3 className="text-base font-bold text-[#102B59]">{item.title}</h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">{item.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 7. MEMBERSHIP PLANS & WALLET TRANSPARENCY */}
      <section id="plans" className="bg-white border-y border-slate-200/80 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-10">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold text-[#174DAA] mb-1">
                মেম্বারশিপ ও ক্রেডিট সিস্টেম
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#102B59] text-balance">
                স্বচ্ছ সাবস্ক্রিপশন প্ল্যান ও পৃথক ওয়ালেট সুবিধা
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                সাবস্ক্রিপশন ও ওয়ালেট ব্যালেন্স সম্পূর্ণ আলাদা। সাবস্ক্রিপশনের মেয়াদ শেষ হলেও
                আপনার ওয়ালেট ক্রেডিট কখনো হারিয়ে যাবে না।
              </p>
            </div>
            <div className="text-xs text-slate-600 bg-[#F4F6FA] border border-slate-200 rounded-xl px-4 py-3 font-mono tabular-nums">
              বিস্তারিত আনলক: <strong className="text-[#102B59]">{settings.detailedUnlockCredits} ক্রেডিট</strong> ·
              সম্পূর্ণ বায়োডাটা: <strong className="text-[#102B59]">{settings.completeUnlockCredits} ক্রেডিট</strong> ·
              পিডিএফ: <strong className="text-[#102B59]">{settings.pdfDownloadCredits} ক্রেডিট</strong>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
            {subscriptionPlans.map((plan) => {
              const highlighted = plan.code === 'GOLD' || plan.code === 'PREMIUM';
              return (
                <div
                  key={plan.code}
                  className={`rounded-2xl p-5 flex flex-col justify-between border ${
                    highlighted
                      ? 'bg-[#102B59] text-white border-[#102B59]'
                      : 'bg-[#F4F6FA] text-[#102B59] border-slate-200'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-xs font-mono font-bold ${
                          highlighted ? 'text-[#FFC928]' : 'text-[#174DAA]'
                        }`}
                      >
                        {plan.code}
                      </span>
                      <span
                        className={`text-xs tabular-nums ${
                          highlighted ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        {plan.durationDays} দিন
                      </span>
                    </div>
                    <h3 className="mt-2 text-base font-bold">{plan.nameBn}</h3>
                    <div className="mt-3 flex items-baseline gap-1 font-mono tabular-nums">
                      <span className="text-2xl font-bold">৳{plan.priceBdt}</span>
                      <span
                        className={`text-xs ${
                          highlighted ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        / {plan.unlockLimit} আনলক
                      </span>
                    </div>

                    <ul className="mt-4 space-y-2 text-xs">
                      {plan.features.map((f, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <Check
                            className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                              highlighted ? 'text-[#FFC928]' : 'text-[#174DAA]'
                            }`}
                          />
                          <span className={highlighted ? 'text-slate-200' : 'text-slate-600'}>
                            {f}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectPlan(plan)}
                    className={`mt-6 w-full py-2.5 px-3 rounded-xl text-xs font-bold transition-colors ${
                      highlighted
                        ? 'bg-[#FFC928] text-[#102B59] hover:bg-[#FFD43B]'
                        : 'bg-[#174DAA] text-white hover:bg-[#123B78]'
                    }`}
                  >
                    {plan.code === 'FREE' ? 'ফ্রি শুরু করুন' : 'প্ল্যান নির্বাচন করুন'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 8. WHY CHOOSE US (Editorial Split) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-5 rounded-2xl overflow-hidden bg-[#102B59] min-h-[300px]">
            <img
              src={MAJLIS_IMG}
              alt="সম্মানজনক পারিবারিক পরিবেশ ও নিরাপদ বিবাহ ব্যবস্থা"
              referrerPolicy="no-referrer"
              loading="lazy"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-7 sm:p-10 flex flex-col justify-center">
            <p className="text-xs font-semibold text-[#174DAA] mb-1">কেন আমাদের বেছে নেবেন</p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#102B59] text-balance">
              গোপনীয়তা, স্বচ্ছ লেনদেন ও শরিয়াহ মানদণ্ডে আপসহীন
            </h2>
            <div className="mt-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
              {[
                {
                  icon: ShieldCheck,
                  title: 'পৃথক ডেটাবেজে সংবেদনশীল তথ্য',
                  body: 'ফোন নম্বর, পূর্ণ ঠিকানা, হোয়াটসঅ্যাপ ও এনআইডি তথ্য পাবলিক কুয়েরিতে কখনো প্রদর্শিত হয় না।',
                },
                {
                  icon: Wallet,
                  title: 'অ্যাটোমিক ওয়ালেট ও ইমমিউটেবল লেজার',
                  body: 'একই প্রোফাইল দ্বিতীয়বার আনলক করলে টাকা কাটে না এবং প্রতিটি লেনদেনের স্থায়ী হিসাব সংরক্ষিত থাকে।',
                },
                {
                  icon: BadgeCheck,
                  title: 'ভুয়া ছবি ও অসম্পূর্ণ তথ্য নিষিদ্ধ',
                  body: 'কোনো স্টক ছবিকে বাস্তব প্রার্থী হিসেবে দেখানো হয় না; নারীদের ছবি প্রকাশে স্পষ্ট সম্মতি বাধ্যতামূলক।',
                },
                {
                  icon: BookOpen,
                  title: 'যোগ্য আলেমের তত্ত্বাবধান ও পরামর্শ',
                  body: 'হিল্লা/সাময়িক হালালা সম্পূর্ণ নিষিদ্ধ এবং পারিবারিক মাসআলায় সরাসরি আলেমের পরামর্শ নেওয়ার ব্যবস্থা।',
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title}>
                    <div className="w-9 h-9 rounded-lg bg-[#F4F6FA] text-[#174DAA] flex items-center justify-center mb-3">
                      <Icon className="w-4 h-4" />
                    </div>
                    <h3 className="text-sm font-bold text-[#102B59]">{item.title}</h3>
                    <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">{item.body}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 9. ISLAMIC MARRIAGE GUIDANCE PREVIEW */}
      <section id="guidance" className="bg-[#102B59] text-white py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6">
              <p className="text-xs font-semibold text-[#FFC928] mb-2">
                ইসলামিক বিবাহ নির্দেশনা
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-white text-balance">
                কুরআন ও সুন্নাহর আলোকে বরকতময় দাম্পত্য জীবনের প্রস্তুতি
              </h2>
              <p className="mt-4 text-sm text-slate-200 leading-relaxed">
                ইসলামে বিবাহের গুরুত্ব, সুন্নাতসমূহ, জীবনসঙ্গী নির্বাচনের সঠিক মানদণ্ড,
                পারিবারিক দায়িত্ব এবং বিবাহসংক্রান্ত শরিয়াহ প্রশ্নোত্তর জানুন। যেকোনো জটিল
                মাসআলায় আমাদের যোগ্য আলেমদের সাথে সরাসরি পরামর্শ করুন।
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('guidance')}
                  className="px-5 py-2.5 rounded-xl bg-[#FFC928] text-[#102B59] font-bold text-sm hover:bg-[#FFD43B] transition-colors"
                >
                  সম্পূর্ণ গাইডলাইন পড়ুন
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('support')}
                  className="px-5 py-2.5 rounded-xl border border-white/30 text-white font-semibold text-sm hover:bg-white/10 transition-colors"
                >
                  আলেমের পরামর্শ নিন
                </button>
              </div>
            </div>
            <div className="lg:col-span-6 grid grid-cols-2 gap-4">
              <div className="rounded-2xl overflow-hidden aspect-[4/3] bg-[#123B78]">
                <img
                  src={GUIDANCE_IMG}
                  alt="ইসলামিক বিবাহ ও সুন্নাহর জ্ঞান"
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="rounded-2xl overflow-hidden aspect-[4/3] bg-[#123B78]">
                <img
                  src={KEEPSAKE_IMG}
                  alt="সুন্নাহ ভিত্তিক পবিত্র বিবাহ বন্ধন"
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 10. FAQ SECTION */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center mb-10">
          <p className="text-xs font-semibold text-[#174DAA] mb-1">সাধারণ প্রশ্নোত্তর</p>
          <h2 className="text-2xl sm:text-3xl font-bold text-[#102B59]">
            সর্বাধিক জিজ্ঞাসিত প্রশ্নসমূহ
          </h2>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
          {faqs.map((item, idx) => {
            const isOpen = openFaqIdx === idx;
            return (
              <div key={'id' in item ? item.id : item.q}>
                <button
                  type="button"
                  onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                >
                  <span className="text-sm font-bold text-[#102B59]">{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#174DAA] shrink-0 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-6 pb-5 text-sm text-slate-600 leading-relaxed">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 11. CONTACT CTA & PREMIUM FOOTER */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <div className="bg-white rounded-2xl border border-slate-200 p-7 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-[#174DAA] mb-1">কাস্টমার সাপোর্ট ও যোগাযোগ</p>
            <h2 className="text-2xl font-bold text-[#102B59]">
              বায়োডাটা, পেমেন্ট বা পারিবারিক যোগাযোগে সহায়তা প্রয়োজন?
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              আমাদের সাপোর্ট টিকেট সিস্টেম অথবা অফিসিয়াল হোয়াটসঅ্যাপ হেল্পডেস্কে সরাসরি যোগাযোগ করুন।
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('support')}
              className="px-5 py-3 rounded-xl bg-[#174DAA] text-white font-semibold text-sm hover:bg-[#123B78] transition-colors whitespace-nowrap"
            >
              সাপোর্ট টিকেট খুলুন
            </button>
            <a
              href={waSupport.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-emerald-600/30 bg-emerald-50 text-emerald-800 font-semibold text-sm hover:bg-emerald-100 transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4" />
              <span>হোয়াটসঅ্যাপ সাপোর্ট</span>
            </a>
          </div>
        </div>
      </section>

      <footer className="bg-[#102B59] text-slate-300 border-t border-white/10 pb-20 lg:pb-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2">
            <div className="text-lg font-bold text-white flex items-center gap-2">
              <span className="w-2.5 h-2.5 rotate-45 bg-[#FFC928] inline-block" />
              <span>Reza Sunnah Nikah</span>
            </div>
            <p className="mt-2 text-xs text-[#FFC928] font-medium">
              রেজা সুন্নাহ নিকাহ — {settings.tagline}
            </p>
            <p className="mt-3 text-xs text-slate-300 leading-relaxed max-w-md">
              একটি নিরাপদ, মর্যাদাপূর্ণ ও ইসলামিক মূল্যবোধভিত্তিক বিবাহ ব্যবস্থাপনা প্ল্যাটফর্ম।
              ১৮ বছরের কম বয়সীদের বায়োডাটা এবং শরিয়াহবিরোধী হিল্লা বা সাময়িক হালালা বিয়ের কোনো
              আয়োজন এখানে সম্পূর্ণ নিষিদ্ধ।
            </p>
          </div>

          <div>
            <h4 className="text-xs font-bold text-white mb-3">দ্রুত লিংক</h4>
            <ul className="space-y-2 text-xs">
              <li>
                <button
                  type="button"
                  onClick={() => onQuickSearch({ gender: 'male', category: 'groom' })}
                  className="hover:text-[#FFC928] transition-colors"
                >
                  পাত্র খুঁজুন
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onQuickSearch({ gender: 'female', category: 'bride' })}
                  className="hover:text-[#FFC928] transition-colors"
                >
                  পাত্রী খুঁজুন
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onQuickSearch({ category: 'special' })}
                  className="hover:text-[#FFC928] transition-colors"
                >
                  বিশেষ বিবাহ সেবা
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('submit')}
                  className="hover:text-[#FFC928] transition-colors"
                >
                  বায়োডাটা জমা দিন
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-bold text-white mb-3">নীতিমালা ও সহায়তা</h4>
            <ul className="space-y-2 text-xs">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('guidance')}
                  className="hover:text-[#FFC928] transition-colors"
                >
                  ইসলামিক বিবাহ গাইড ও শরিয়াহ নীতি
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('support')}
                  className="hover:text-[#FFC928] transition-colors"
                >
                  কাস্টমার সাপোর্ট ও অভিযোগ
                </button>
              </li>
              <li className="text-slate-400">ইমেইল: {settings.supportEmail}</li>
              <li className="text-slate-400 font-mono">WhatsApp: +{settings.officialWhatsapp}</li>
            </ul>
          </div>
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400">
          <span>© {new Date().getFullYear()} Reza Sunnah Nikah. সর্বস্বত্ব সংরক্ষিত।</span>
          <span>গোপনীয়তা ও শরিয়াহ সুরক্ষা নীতিমালা অনুসরণে পরিচালিত</span>
        </div>
      </footer>
    </div>
  );
};
