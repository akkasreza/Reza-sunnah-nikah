import React, { useState } from 'react';
import {
  FilePlus2,
  Home,
  LayoutDashboard,
  Menu,
  Search,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { AppView } from '../types';

interface NavbarProps {
  currentView: AppView;
  onNavigate: (view: AppView) => void;
  onOpenAuth: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentView,
  onNavigate,
  onOpenAuth,
}) => {
  const { user, staffRole, unreadCount } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: { label: string; view: AppView }[] = [
    { label: 'হোম', view: 'home' },
    { label: 'বায়োডাটা খুঁজুন', view: 'search' },
    { label: 'বায়োডাটা জমা দিন', view: 'submit' },
    { label: 'ইসলামিক গাইড', view: 'guidance' },
    { label: 'সাপোর্ট', view: 'support' },
  ];

  const handleNav = (view: AppView) => {
    setMobileMenuOpen(false);
    onNavigate(view);
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single clean brand wordmark */}
          <button
            type="button"
            onClick={() => handleNav('home')}
            className="text-lg sm:text-xl font-bold tracking-tight text-[#102B59] whitespace-nowrap shrink-0 flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#174DAA] rounded-md"
          >
            <span className="w-2.5 h-2.5 rotate-45 bg-[#FFC928] border border-[#174DAA] inline-block shrink-0" />
            <span>Reza Sunnah Nikah</span>
          </button>

          {/* Zone 2: 5 clean single-line navigation links */}
          <nav
            aria-label="প্রধান নেভিগেশন"
            className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            {navItems.map((item) => {
              const active = currentView === item.view;
              return (
                <button
                  key={item.view}
                  type="button"
                  onClick={() => handleNav(item.view)}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'text-[#174DAA] font-semibold'
                      : 'text-slate-600 hover:text-[#102B59]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute left-0 right-0 -bottom-1 h-0.5 bg-[#FFC928] rounded-full" />
                  )}
                </button>
              );
            })}
            {staffRole && (
              <button
                type="button"
                onClick={() => handleNav('admin')}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors ${
                  currentView === 'admin'
                    ? 'text-[#174DAA] font-semibold'
                    : 'text-slate-600 hover:text-[#102B59]'
                }`}
              >
                অ্যাডমিন প্যানেল
                {currentView === 'admin' && (
                  <span className="absolute left-0 right-0 -bottom-1 h-0.5 bg-[#FFC928] rounded-full" />
                )}
              </button>
            )}
          </nav>

          {/* Zone 3: Single primary action button */}
          <div className="flex items-center gap-3 shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => handleNav('dashboard')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#174DAA] text-white text-sm font-semibold hover:bg-[#123B78] transition-colors whitespace-nowrap shrink-0"
              >
                <LayoutDashboard className="w-4 h-4" />
                <span>ড্যাশবোর্ড</span>
                {unreadCount > 0 && (
                  <span className="ml-0.5 text-xs font-mono tabular-nums text-[#FFC928]">
                    ({unreadCount})
                  </span>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#174DAA] text-white text-sm font-semibold hover:bg-[#123B78] transition-colors whitespace-nowrap shrink-0"
              >
                <UserCheck className="w-4 h-4" />
                <span>লগইন / রেজিস্ট্রেশন</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="মেনু টগল করুন"
              className="lg:hidden p-2 rounded-lg text-[#102B59] hover:bg-slate-100 transition-colors"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
            {navItems.map((item) => (
              <button
                key={item.view}
                type="button"
                onClick={() => handleNav(item.view)}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                  currentView === item.view
                    ? 'bg-[#F4F6FA] text-[#174DAA] font-semibold'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                {item.label}
              </button>
            ))}
            {staffRole && (
              <button
                type="button"
                onClick={() => handleNav('admin')}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium flex items-center gap-2 ${
                  currentView === 'admin'
                    ? 'bg-[#F4F6FA] text-[#174DAA] font-semibold'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <ShieldCheck className="w-4 h-4 text-[#174DAA]" />
                অ্যাডমিন প্যানেল
              </button>
            )}
          </div>
        )}
      </header>

      {/* Compact Mobile Bottom Navigation (<= 56px height to stay well within 15% mobile sticky cap) */}
      <nav
        aria-label="মোবাইল নিচের নেভিগেশন"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-14 bg-white border-t border-slate-200 grid grid-cols-4"
      >
        <button
          type="button"
          onClick={() => handleNav('home')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            currentView === 'home' ? 'text-[#174DAA]' : 'text-slate-500'
          }`}
        >
          <Home className="w-4 h-4" />
          <span>হোম</span>
        </button>
        <button
          type="button"
          onClick={() => handleNav('search')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            currentView === 'search' ? 'text-[#174DAA]' : 'text-slate-500'
          }`}
        >
          <Search className="w-4 h-4" />
          <span>খুঁজুন</span>
        </button>
        <button
          type="button"
          onClick={() => handleNav('submit')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            currentView === 'submit' ? 'text-[#174DAA]' : 'text-slate-500'
          }`}
        >
          <FilePlus2 className="w-4 h-4" />
          <span>বায়োডাটা</span>
        </button>
        <button
          type="button"
          onClick={() => (user ? handleNav('dashboard') : onOpenAuth())}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            currentView === 'dashboard' ? 'text-[#174DAA]' : 'text-slate-500'
          }`}
        >
          <LayoutDashboard className="w-4 h-4" />
          <span>{user ? 'অ্যাকাউন্ট' : 'লগইন'}</span>
        </button>
      </nav>
    </>
  );
};
