import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { AuthModal } from './components/AuthModal';
import { HomePage } from './components/HomePage';
import { EMPTY_FILTERS, SearchPage } from './components/SearchPage';
import { ProfileDetailPage } from './components/ProfileDetailPage';
import { BiodataWizard } from './components/BiodataWizard';
import { UserDashboard, type DashboardTab } from './components/UserDashboard';
import { AdminDashboard } from './components/AdminDashboard';
import { GuidanceAndSupportPage } from './components/GuidanceAndSupportPage';
import { SuspensionAppeal } from './components/SuspensionAppeal';
import { fetchActiveFeaturedProfiles, fetchApprovedProfiles, toggleProfileFavourite } from './services/db';
import type { AppView, BiodataProfile, SearchFilters, SubscriptionPlan } from './types';

function RezaSunnahNikahApp() {
  const {
    user,
    account,
    myProfiles,
    favourites,
    settings,
    subscriptionPlans,
    refreshUserData,
  } = useAuth();

  const [view, setView] = useState<AppView>('home');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [approvedProfiles, setApprovedProfiles] = useState<BiodataProfile[]>([]);
  const [featuredProfiles, setFeaturedProfiles] = useState<BiodataProfile[]>([]);
  const [loadingProfiles, setLoadingProfiles] = useState(true);
  const [searchFilters, setSearchFilters] = useState<SearchFilters>(EMPTY_FILTERS);
  const [selectedProfile, setSelectedProfile] = useState<BiodataProfile | null>(null);
  const [editingProfile, setEditingProfile] = useState<BiodataProfile | null>(null);
  const [dashboardTab, setDashboardTab] = useState<DashboardTab>('overview');
  const [toast, setToast] = useState<string | null>(null);
  const [accountSuspended, setAccountSuspended] = useState(false);
  const [cmsContent, setCmsContent] = useState<{banners:any[];sections:any[];faqs:any[];guidance:any[];maintenance:{enabled:boolean;message?:string}}>({banners:[],sections:[],faqs:[],guidance:[],maintenance:{enabled:false}});

  const loadApproved = useCallback(async () => {
    setLoadingProfiles(true);
    try {
      const list = await fetchApprovedProfiles(120);
      setApprovedProfiles(list);
      const featured = await fetchActiveFeaturedProfiles().catch((err) => { console.error('Failed loading featured profiles:', err); return []; });
      setFeaturedProfiles(featured);
    } catch (err) {
      console.error('Failed loading approved profiles:', err);
    } finally {
      setLoadingProfiles(false);
    }
  }, []);

  useEffect(() => {
    const loadCms = () => fetch('/api/public/content').then(r=>r.json()).then(data=>setCmsContent({banners:data.banners||[],sections:data.sections||[],faqs:data.faqs||[],guidance:data.guidance||[],maintenance:data.maintenance||{enabled:false}})).catch(()=>undefined);
    loadApproved(); void loadCms();
    const handler = () => { void loadCms(); };
    window.addEventListener('reza:cms-updated', handler);
    return () => window.removeEventListener('reza:cms-updated', handler);
  }, [loadApproved]);

  useEffect(()=>{let active=true;if(user){user.getIdToken().then(token=>fetch('/api/account/status',{headers:{Authorization:`Bearer ${token}`}})).then(r=>r.json()).then(d=>{if(active)setAccountSuspended(d.isActive===false);}).catch(()=>undefined);}else setAccountSuspended(false);return()=>{active=false;};},[user]);

  // Sync dynamic document title & meta description from live website settings
  useEffect(() => {
    if (settings.seoTitle) {
      document.title = settings.seoTitle;
    }
  }, [settings.seoTitle]);

  // Prompt new signed-in members once if they haven't added a mobile number yet
  useEffect(() => {
    if (user && account && !account.mobile) {
      setAuthModalOpen(true);
    }
  }, [user, account]);

  const favouriteIds = useMemo(
    () => new Set(favourites.map((f) => f.profileId)),
    [favourites]
  );

  const viewerProfile = myProfiles[0] || null;

  const navigate = (nextView: AppView) => {
    if (nextView !== 'submit') {
      setEditingProfile(null);
    }
    setView(nextView);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleQuickSearch = (partial: Partial<SearchFilters>) => {
    setSearchFilters({ ...EMPTY_FILTERS, ...partial });
    navigate('search');
  };

  const handleOpenProfile = (profile: BiodataProfile) => {
    setSelectedProfile(profile);
    navigate('profile');
  };

  const handleToggleFavourite = async (profile: BiodataProfile) => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    const isSaved = favouriteIds.has(profile.id);
    await toggleProfileFavourite(user.uid, profile.id, profile.profileCode, isSaved);
    await refreshUserData();
    setToast(
      isSaved
        ? `${profile.profileCode} ফেভারিট তালিকা থেকে সরানো হয়েছে।`
        : `${profile.profileCode} ফেভারিট তালিকায় যুক্ত হয়েছে।`
    );
  };

  const handleSelectPlan = (plan: SubscriptionPlan) => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    setDashboardTab('membership');
    navigate('dashboard');
    setToast(`${plan.nameBn} নির্বাচন করতে নিচের সক্রিয়করণ বাটনে ক্লিক করুন।`);
  };

  return (
    <div className="min-h-screen bg-[#F4F6FA] text-[#102B59] flex flex-col">
      <Navbar
        currentView={view}
        onNavigate={navigate}
        onOpenAuth={() => setAuthModalOpen(true)}
      />

      {toast && (
        <div className="fixed top-20 right-4 z-50 max-w-sm bg-[#102B59] text-white px-4 py-3 rounded-xl shadow-lg border border-[#FFC928]/40 flex items-start gap-2.5 text-xs">
          <CheckCircle2 className="w-4 h-4 text-[#FFC928] shrink-0 mt-0.5" />
          <span className="flex-1 leading-relaxed">{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="বিজ্ঞপ্তি বন্ধ করুন"
            className="text-slate-300 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {cmsContent.maintenance.enabled && !accountSuspended && view !== 'admin' && <div className="fixed inset-0 z-40 grid place-items-center bg-[#102B59]/95 px-5 text-center text-white"><div className="max-w-lg rounded-3xl border border-white/15 bg-white/10 p-8 backdrop-blur"><p className="text-xs font-bold tracking-widest text-[#FFC928]">REZA SUNNAH NIKAH</p><h2 className="mt-3 text-2xl font-bold">সাইট রক্ষণাবেক্ষণ চলছে</h2><p className="mt-3 text-sm leading-7 text-blue-100">{cmsContent.maintenance.message || 'সাময়িক অসুবিধার জন্য আমরা দুঃখিত। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।'}</p><div className="mt-6 flex flex-wrap justify-center gap-2">{!user&&<button onClick={()=>setAuthModalOpen(true)} className="rounded-xl border border-white/30 px-5 py-2.5 text-xs font-bold text-white">অ্যাডমিন লগইন</button>}<button onClick={()=>navigate('admin')} className="rounded-xl bg-[#FFC928] px-5 py-2.5 text-xs font-bold text-[#102B59]">অ্যাডমিন প্রবেশ</button></div></div></div>}
      <div className="flex-1">
        {accountSuspended && view !== 'admin' ? <SuspensionAppeal /> : <>
        {view === 'home' && (
          <HomePage
            profiles={approvedProfiles}
            featuredProfiles={featuredProfiles}
            loadingProfiles={loadingProfiles}
            viewerProfile={viewerProfile}
            favouriteIds={favouriteIds}
            subscriptionPlans={subscriptionPlans}
            settings={settings}
            onNavigate={navigate}
            onQuickSearch={handleQuickSearch}
            onOpenProfile={handleOpenProfile}
            onToggleFavourite={handleToggleFavourite}
            onSelectPlan={handleSelectPlan}
            cmsBanners={cmsContent.banners}
            cmsSections={cmsContent.sections}
            cmsFaqs={cmsContent.faqs}
          />
        )}

        {view === 'search' && (
          <SearchPage
            profiles={approvedProfiles}
            loading={loadingProfiles}
            filters={searchFilters}
            viewerProfile={viewerProfile}
            favouriteIds={favouriteIds}
            settings={settings}
            onChangeFilters={setSearchFilters}
            onOpenProfile={handleOpenProfile}
            onToggleFavourite={handleToggleFavourite}
          />
        )}

        {view === 'profile' && selectedProfile && (
          <ProfileDetailPage
            profile={selectedProfile}
            viewerProfile={viewerProfile}
            isFavourite={favouriteIds.has(selectedProfile.id)}
            onBack={() => navigate('search')}
            onOpenAuth={() => setAuthModalOpen(true)}
            onOpenWalletRecharge={() => {
              setDashboardTab('recharge');
              navigate('dashboard');
            }}
            onToggleFavourite={handleToggleFavourite}
          />
        )}

        {view === 'submit' && (
          <BiodataWizard
            editingProfile={editingProfile}
            onOpenAuth={() => setAuthModalOpen(true)}
            onSubmitted={(code) => {
              setEditingProfile(null);
              setDashboardTab('biodata');
              navigate('dashboard');
              setToast(
                `বায়োডাটা (${code}) সফলভাবে জমা হয়েছে (Pending Approval)। অ্যাডমিন অনুমোদনের পর এটি প্রকাশিত হবে।`
              );
            }}
          />
        )}

        {view === 'dashboard' && (
          <UserDashboard
            initialTab={dashboardTab}
            allApprovedProfiles={approvedProfiles}
            onOpenAuth={() => setAuthModalOpen(true)}
            onOpenProfile={handleOpenProfile}
            onEditBiodata={(prof) => {
              setEditingProfile(prof);
              navigate('submit');
            }}
            onGoSubmit={() => {
              setEditingProfile(null);
              navigate('submit');
            }}
          />
        )}

        {view === 'admin' && (
          <AdminDashboard
            onOpenProfile={handleOpenProfile}
            onRefreshPublicProfiles={loadApproved}
          />
        )}

        {(view === 'guidance' || view === 'support') && (
          <GuidanceAndSupportPage
            mode={view}
            onSwitchMode={(m) => navigate(m)}
            onOpenAuth={() => setAuthModalOpen(true)}
            cmsGuidance={cmsContent.guidance}
          />
        )}
        </>}
      </div>

      <AuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <RezaSunnahNikahApp />
      </AuthProvider>
    </ErrorBoundary>
  );
}
