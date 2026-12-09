import React, { useCallback, useEffect, useState } from 'react';
import { jsPDF } from 'jspdf';
import {
  AlertTriangle,
  BadgeCheck,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  Download,
  Search,
  BarChart3,
  Database,
  EyeOff,
  FileCheck2,
  Flag,
  RefreshCw,
  Settings,
  Shield,
  Sliders,
  Trash2,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AdminIntelligencePanel } from './AdminIntelligencePanel';
import { AdminManagementPanel } from './AdminManagementPanel';
import { fetchFinanceSnapshot, financeAdjustWallet, financeCompleteRefund, financeRejectRefund, financeRequestRefund, financeReviewPayment, type FinanceSnapshot } from '../services/financeApi';
import {
  adminAssignStaffRole,
  adminDeleteProfile,
  adminFetchDashboardDatasets,
  adminInitializeCatalogAndDefaults,
  adminModerateProfile,
  adminRemoveStaffRole,
  adminReplySupportTicket,
  adminSaveRechargePackage,
  adminSaveSubscriptionPlan,
  adminSaveWebsiteSettings,
  adminUpdateReportStatus,
  fetchRechargePackages,
  fetchSubscriptionPlans,
} from '../services/db';
import type {
  AdminAuditLog,
  BiodataProfile,
  PaymentRecord,
  ProfileReport,
  ProfileStatus,
  RechargePackage,
  StaffRole,
  SubscriptionPlan,
  SupportTicket,
  TicketStatus,
  UserAccount,
  UserRoleRecord,
  UserSubscription,
  Wallet as WalletType,
  WalletTransaction,
  WebsiteSettings,
} from '../types';

type AdminTab =
  | 'overview'
  | 'analytics'
  | 'intelligence'
  | 'management'
  | 'profiles'
  | 'payments'
  | 'pricing'
  | 'users_roles'
  | 'tickets_reports'
  | 'settings'
  | 'audit';

interface AdminDashboardProps {
  onOpenProfile: (profile: BiodataProfile) => void;
  onRefreshPublicProfiles: () => Promise<void>;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  onOpenProfile,
  onRefreshPublicProfiles,
}) => {
  const { user, staffRole, settings, refreshPlatformConfig, refreshUserData } = useAuth();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  // Datasets
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [profiles, setProfiles] = useState<BiodataProfile[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [wallets, setWallets] = useState<WalletType[]>([]);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [subscriptions, setSubscriptions] = useState<UserSubscription[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [reports, setReports] = useState<ProfileReport[]>([]);
  const [roles, setRoles] = useState<UserRoleRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);
  const [packages, setPackages] = useState<RechargePackage[]>([]);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [financeSnapshot, setFinanceSnapshot] = useState<FinanceSnapshot | null>(null);
  const [refundReasons, setRefundReasons] = useState<Record<string, string>>({});
  const [refundReferences, setRefundReferences] = useState<Record<string, string>>({});

  // Filter & Form states
  const [profileStatusFilter, setProfileStatusFilter] = useState<'all' | ProfileStatus>('all');
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});
  const [paymentNotes, setPaymentNotes] = useState<Record<string, string>>({});
  const [ticketReplies, setTicketReplies] = useState<Record<string, string>>({});
  const [userSearch, setUserSearch] = useState('');
  const [paymentSearch, setPaymentSearch] = useState('');
  const [profileSearch, setProfileSearch] = useState('');

  // Manual wallet adjust
  const [manualUid, setManualUid] = useState('');
  const [manualAmount, setManualAmount] = useState('50');
  const [manualDir, setManualDir] = useState<'credit' | 'debit'>('credit');
  const [manualReason, setManualReason] = useState('');

  // Role assignment
  const [roleUid, setRoleUid] = useState('');
  const [roleEmail, setRoleEmail] = useState('');
  const [roleType, setRoleType] = useState<StaffRole>('moderator');

  // Editable Website Settings
  const [cfg, setCfg] = useState<Omit<WebsiteSettings, 'updatedAt'>>({
    siteName: settings.siteName,
    siteNameBn: settings.siteNameBn,
    tagline: settings.tagline,
    officialWhatsapp: settings.officialWhatsapp,
    supportEmail: settings.supportEmail,
    detailedUnlockCredits: settings.detailedUnlockCredits,
    completeUnlockCredits: settings.completeUnlockCredits,
    pdfDownloadCredits: settings.pdfDownloadCredits,
    bkashNumber: settings.bkashNumber,
    nagadNumber: settings.nagadNumber,
    rocketNumber: settings.rocketNumber,
    gatewayConfigured: settings.gatewayConfigured,
    seoTitle: settings.seoTitle,
    seoDescription: settings.seoDescription,
  });

  useEffect(() => {
    setCfg({
      siteName: settings.siteName,
      siteNameBn: settings.siteNameBn,
      tagline: settings.tagline,
      officialWhatsapp: settings.officialWhatsapp,
      supportEmail: settings.supportEmail,
      detailedUnlockCredits: settings.detailedUnlockCredits,
      completeUnlockCredits: settings.completeUnlockCredits,
      pdfDownloadCredits: settings.pdfDownloadCredits,
      bkashNumber: settings.bkashNumber,
      nagadNumber: settings.nagadNumber,
      rocketNumber: settings.rocketNumber,
      gatewayConfigured: settings.gatewayConfigured,
      seoTitle: settings.seoTitle,
      seoDescription: settings.seoDescription,
    });
  }, [settings]);

  const loadAll = useCallback(async () => {
    if (!staffRole) return;
    setLoading(true);
    try {
      const [data, pkgs, subPlans, finance] = await Promise.all([
        adminFetchDashboardDatasets(staffRole),
        fetchRechargePackages(true),
        fetchSubscriptionPlans(true),
        ['super_admin', 'admin', 'finance_manager'].includes(staffRole) ? fetchFinanceSnapshot().catch(() => null) : Promise.resolve(null),
      ]);
      setUsers(data.users);
      setProfiles(data.profiles);
      setPayments(data.payments);
      setWallets(data.wallets);
      setTransactions(data.transactions);
      setSubscriptions(data.subscriptions);
      setTickets(data.tickets);
      setReports(data.reports);
      setRoles(data.roles);
      setAuditLogs(data.auditLogs);
      setPackages(pkgs);
      setPlans(subPlans);
      if (finance) {
        setFinanceSnapshot(finance);
        // Financial datasets are fetched through the trusted Vercel + Firebase Admin API.
        setPayments(finance.payments as PaymentRecord[]);
        setWallets(finance.wallets as WalletType[]);
        setTransactions(finance.ledger as WalletTransaction[]);
        setSubscriptions(finance.subscriptions as UserSubscription[]);
      } else {
        setFinanceSnapshot(null);
      }
    } catch (err: any) {
      setNotice({ type: 'err', msg: err?.message || 'অ্যাডমিন ডেটা লোড করা যায়নি।' });
    } finally {
      setLoading(false);
    }
  }, [staffRole]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  if (!user || !staffRole) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-white rounded-2xl border border-slate-200 p-10">
          <Shield className="w-10 h-10 text-red-600 mx-auto mb-3" />
          <h1 className="text-xl font-bold text-[#102B59]">অ্যাডমিন অনুমোদন প্রয়োজন</h1>
          <p className="mt-2 text-xs text-slate-600">
            এই প্যানেলে প্রবেশের জন্য অনুমোদিত Super Admin, Admin, Moderator, Finance Manager
            অথবা Support Staff ভূমিকা প্রয়োজন।
          </p>
        </div>
      </div>
    );
  }

  const actor = { uid: user.uid, email: user.email || '', role: staffRole };
  const canMod = staffRole === 'super_admin' || staffRole === 'admin' || staffRole === 'moderator';
  const canFin =
    staffRole === 'super_admin' || staffRole === 'admin' || staffRole === 'finance_manager';
  const canSup =
    staffRole === 'super_admin' || staffRole === 'admin' || staffRole === 'support_staff';
  const isAdm = staffRole === 'super_admin' || staffRole === 'admin';
  const isSuper = staffRole === 'super_admin';

  // KPI calculations
  const maleProfiles = profiles.filter((p) => p.gender === 'male').length;
  const femaleProfiles = profiles.filter((p) => p.gender === 'female').length;
  const pendingProfiles = profiles.filter((p) => p.status === 'pending').length;
  const approvedProfiles = profiles.filter((p) => p.status === 'approved').length;
  const rejectedProfiles = profiles.filter((p) => p.status === 'rejected').length;
  const totalRevenue = payments
    .filter((p) => p.status === 'approved')
    .reduce((s, p) => s + (p.amountBdt || 0), 0);
  const walletLiability = wallets.reduce((s, w) => s + (w.balance || 0), 0);
  const activeSubsCount = subscriptions.filter((s) => s.status === 'active').length;

  const runAction = async (fn: () => Promise<void>, successMsg: string) => {
    setBusy(true);
    setNotice(null);
    try {
      await fn();
      await Promise.all([loadAll(), refreshPlatformConfig(), refreshUserData(), onRefreshPublicProfiles()]);
      setNotice({ type: 'ok', msg: successMsg });
    } catch (err: any) {
      setNotice({ type: 'err', msg: err?.message || 'কার্যক্রম ব্যর্থ হয়েছে।' });
    } finally {
      setBusy(false);
    }
  };

  const allTabs: { id: AdminTab; label: string; icon: any; allowed: boolean }[] = [
    { id: 'overview', label: 'ওভারভিউ', icon: Database, allowed: true },
    { id: 'analytics', label: 'অ্যানালিটিক্স ও রিপোর্ট', icon: BarChart3, allowed: canFin },
    { id: 'intelligence', label: 'Admin Intelligence', icon: Shield, allowed: canMod || isAdm },
    { id: 'management', label: 'Complete Management', icon: Settings, allowed: true },
    { id: 'profiles', label: `বায়োডাটা (${pendingProfiles})`, icon: FileCheck2, allowed: canMod },
    { id: 'payments', label: 'পেমেন্ট ও ওয়ালেট', icon: Wallet, allowed: canFin },
    { id: 'pricing', label: 'প্যাকেজ ও প্রাইসিং', icon: Sliders, allowed: canFin || isAdm },
    { id: 'users_roles', label: 'ইউজার ও রোলস', icon: Users, allowed: isAdm },
    { id: 'tickets_reports', label: 'টিকেট ও রিপোর্ট', icon: Flag, allowed: canSup || canMod },
    { id: 'settings', label: 'সাইট ও SEO', icon: Settings, allowed: isAdm },
    { id: 'audit', label: 'অডিট লগ', icon: ClipboardList, allowed: true },
  ];
  const tabs = allTabs.filter((t) => t.allowed);

  const visibleProfiles =
    (profileStatusFilter === 'all' ? profiles : profiles.filter((p) => p.status === profileStatusFilter))
      .filter((p) => `${p.profileCode} ${p.displayName} ${p.district} ${p.profession}`.toLowerCase().includes(profileSearch.toLowerCase()));

  const timestampMs = (value: any) => value?.toMillis?.() ?? (value?.seconds ? value.seconds * 1000 : (typeof value === 'number' ? value : 0));
  const approvedPayments = payments.filter((p) => p.status === 'approved');
  const revenueForDays = (days: number) => approvedPayments.filter((p) => timestampMs(p.createdAt) >= Date.now() - days * 86400000).reduce((sum, p) => sum + (p.amountBdt || 0), 0);
  const exportCsv = (filename: string, rows: Array<Record<string, unknown>>) => {
    if (!rows.length) { setNotice({ type: 'err', msg: 'এক্সপোর্ট করার মতো ডেটা নেই।' }); return; }
    const keys = Object.keys(rows[0]);
    const quote = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = [keys.map(quote).join(','), ...rows.map((row) => keys.map((key) => quote(row[key])).join(','))].join('\r\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = filename; a.click(); URL.revokeObjectURL(url);
  };
  const duplicateGroups = Object.values(profiles.reduce<Record<string, BiodataProfile[]>>((acc, profile) => {
    const key = `${profile.userId}|${profile.dateOfBirth}|${profile.gender}`;
    (acc[key] ||= []).push(profile); return acc;
  }, {})).filter((group) => group.length > 1);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 lg:pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <p className="text-xs font-mono font-semibold text-[#174DAA] uppercase">
            RBAC Role: {staffRole}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#102B59]">
            রেজা সুন্নাহ নিকাহ — অ্যাডমিন কনসোল
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {isAdm && (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                runAction(
                  () => adminInitializeCatalogAndDefaults(actor),
                  'ডিফল্ট সেটিংস, ৫টি রিচার্জ প্যাকেজ ও ৫টি সাবস্ক্রিপশন প্ল্যান Firestore-এ সংরক্ষিত হয়েছে।'
                )
              }
              className="px-4 py-2 rounded-xl bg-[#FFC928] text-[#102B59] text-xs font-bold hover:bg-[#FFD43B] disabled:opacity-60"
            >
              প্ল্যাটফর্ম ক্যাটালগ ইনিশিয়ালাইজ করুন
            </button>
          )}
          <button
            type="button"
            disabled={loading}
            onClick={loadAll}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-[#102B59] hover:border-[#174DAA]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>রিফ্রেশ</span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 bg-white p-1.5 rounded-2xl border border-slate-200 mb-6">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setNotice(null);
                setTab(t.id);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#174DAA] text-white'
                  : 'text-slate-600 hover:bg-[#F4F6FA] hover:text-[#102B59]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {notice && (
        <div
          className={`mb-6 p-4 rounded-xl border text-xs flex items-start gap-2.5 ${
            notice.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {notice.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{notice.msg}</span>
        </div>
      )}

      {/* TAB 1: OVERVIEW (All 11 KPIs) */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            <KpiBox label="মোট ইউজার" value={`${users.length}`} />
            <KpiBox label="মোট প্রোফাইল" value={`${profiles.length}`} />
            <KpiBox label="পাত্রের প্রোফাইল" value={`${maleProfiles}`} />
            <KpiBox label="পাত্রীর প্রোফাইল" value={`${femaleProfiles}`} />
            <KpiBox label="অপেক্ষমাণ (Pending)" value={`${pendingProfiles}`} highlight />
            <KpiBox label="অনুমোদিত (Approved)" value={`${approvedProfiles}`} />
            <KpiBox label="বাতিল (Rejected)" value={`${rejectedProfiles}`} />
            <KpiBox label="মোট আয় (অনুমোদিত)" value={`৳${totalRevenue}`} />
            <KpiBox label="ওয়ালেট ব্যালেন্স দায়" value={`${walletLiability} ক্রেডিট`} />
            <KpiBox label="মোট লেনদেন" value={`${transactions.length}`} />
            <KpiBox label="সক্রিয় সাবস্ক্রিপশন" value={`${activeSubsCount}`} />
            <KpiBox
              label="খোলা টিকেট ও রিপোর্ট"
              value={`${tickets.filter((t) => t.status === 'open').length + reports.filter((r) => r.status === 'open').length}`}
            />
          </div>
        </div>
      )}

      {tab === 'intelligence' && (canMod || isAdm) && (
        <AdminIntelligencePanel
          users={users}
          profiles={profiles}
          staffRole={staffRole}
          currentUserId={user.uid}
          onModerateProfile={async (profile, verified) => {
            await adminModerateProfile({ profile, status: 'approved', isVerified: verified, actor });
            await Promise.all([loadAll(), onRefreshPublicProfiles()]);
          }}
          onRefresh={loadAll}
        />
      )}

      {tab === 'management' && (
        <AdminManagementPanel staffRole={staffRole} currentUserId={user.uid} onRefresh={loadAll} />
      )}

      {tab === 'analytics' && canFin && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiBox label="আজকের অনুমোদিত আয়" value={`৳${revenueForDays(1)}`} />
            <KpiBox label="গত ৭ দিনের আয়" value={`৳${revenueForDays(7)}`} />
            <KpiBox label="গত ৩০ দিনের আয়" value={`৳${revenueForDays(30)}`} />
            <KpiBox label="Wallet Liability" value={`${walletLiability} ক্রেডিট`} />
          </div>
          <section className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
              <div><h2 className="font-bold text-[#102B59]">Financial Management & Reconciliation</h2><p className="text-xs text-slate-500 mt-1">অনুমোদিত পেমেন্ট, ওয়ালেট লেজার ও সাবস্ক্রিপশনের সারসংক্ষেপ</p></div>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => exportCsv('reza-payments.csv', payments.map(p => ({ transactionId:p.transactionId, userEmail:p.userEmail, method:p.method, amountBdt:p.amountBdt, credits:p.creditsAmount, status:p.status, createdAt:new Date(timestampMs(p.createdAt)).toISOString() })))} className="inline-flex items-center gap-2 rounded-lg bg-[#174DAA] px-3 py-2 text-xs font-semibold text-white"><Download size={14}/> পেমেন্ট CSV</button>
                <button onClick={() => exportCsv('reza-wallet-ledger.csv', transactions.map(t => ({ id:t.id, userId:t.userId, type:t.type, amount:t.amount, balanceBefore:t.balanceBefore, balanceAfter:t.balanceAfter, referenceId:t.referenceId, createdAt:new Date(timestampMs(t.createdAt)).toISOString() })))} className="inline-flex items-center gap-2 rounded-lg bg-[#102B59] px-3 py-2 text-xs font-semibold text-white"><Download size={14}/> Wallet Ledger CSV</button>
                <button onClick={() => exportCsv('reza-subscriptions.csv', subscriptions.map(sub => ({ id:sub.id, userId:sub.userId, planCode:sub.planCode, planName:sub.planName, status:sub.status, unlocksTotal:sub.unlocksTotal, unlocksUsed:sub.unlocksUsed, startsAt:new Date(timestampMs(sub.startsAt)).toISOString(), expiresAt:new Date(timestampMs(sub.expiresAt)).toISOString(), paymentId:sub.paymentId })))} className="inline-flex items-center gap-2 rounded-lg bg-[#174DAA] px-3 py-2 text-xs font-semibold text-white"><Download size={14}/> Subscription CSV</button>
                <button onClick={() => exportCsv('reza-refunds.csv', (financeSnapshot?.refunds || []).map(r => ({ paymentId:r.paymentId, userId:r.userId, amountBdt:r.amountBdt, creditsReversed:r.creditsReversed, status:r.status, reason:r.reason, externalRefundReference:r.externalRefundReference })))} className="inline-flex items-center gap-2 rounded-lg bg-[#102B59] px-3 py-2 text-xs font-semibold text-white"><Download size={14}/> Refund CSV</button>
                <button onClick={() => { const doc = new jsPDF(); const rows = [
                  'REZA SUNNAH NIKAH - FINANCIAL REPORT',
                  `Generated: ${new Date().toISOString()}`,
                  `Approved revenue (all loaded): BDT ${financeSnapshot?.summary.grossApprovedBdt ?? totalRevenue}`,
                  `Today: BDT ${financeSnapshot?.summary.revenueTodayBdt ?? revenueForDays(1)}`,
                  `Last 7 days: BDT ${financeSnapshot?.summary.revenue7DaysBdt ?? revenueForDays(7)}`,
                  `Last 30 days: BDT ${financeSnapshot?.summary.revenue30DaysBdt ?? revenueForDays(30)}`,
                  `Wallet liability: ${financeSnapshot?.summary.walletLiabilityCredits ?? walletLiability} credits`,
                  `Active subscriptions: ${financeSnapshot?.summary.activeSubscriptions ?? activeSubsCount}`,
                  `Reconciliation issues: ${financeSnapshot?.issues.length ?? 0}`,
                  '', 'MONTHLY APPROVED REVENUE',
                  ...Object.entries(financeSnapshot?.summary.monthlyRevenue || {}).sort(([a],[b]) => a.localeCompare(b)).map(([month, amount]) => `${month}: BDT ${amount}`),
                  '', 'RECONCILIATION ISSUES',
                  ...(financeSnapshot?.issues || []).slice(0, 35).map((issue) => `${issue.severity.toUpperCase()} | ${issue.type} | ${issue.transactionId || issue.paymentId || ''}`),
                ]; let y = 16; for (const line of rows) { if (y > 280) { doc.addPage(); y = 16; } doc.text(String(line).slice(0, 110), 14, y); y += 7; } doc.save('reza-financial-report.pdf'); }} className="inline-flex items-center gap-2 rounded-lg bg-[#B7791F] px-3 py-2 text-xs font-semibold text-white"><Download size={14}/> PDF রিপোর্ট</button>
              </div>
            </div>
            <div className="grid md:grid-cols-3 gap-3">
              <div className="rounded-xl bg-[#F4F6FA] p-4"><p className="text-xs text-slate-500">Approved Payment Count</p><p className="text-2xl font-bold text-[#102B59]">{approvedPayments.length}</p></div>
              <div className="rounded-xl bg-[#F4F6FA] p-4"><p className="text-xs text-slate-500">Pending Payment</p><p className="text-2xl font-bold text-amber-700">{payments.filter(p=>p.status==='pending').length}</p></div>
              <div className="rounded-xl bg-[#F4F6FA] p-4"><p className="text-xs text-slate-500">Rejected Payment</p><p className="text-2xl font-bold text-red-700">{payments.filter(p=>p.status==='rejected').length}</p></div>
            </div>
            <div className="mt-5"><h3 className="text-sm font-bold text-[#102B59] mb-3">গত ৭ দিনের আয় (দৈনিক)</h3><div className="grid grid-cols-7 gap-2 items-end h-36">{Array.from({length:7},(_,i)=>{const day=new Date();day.setHours(0,0,0,0);day.setDate(day.getDate()-(6-i));const next=new Date(day);next.setDate(next.getDate()+1);const amount=approvedPayments.filter(p=>timestampMs(p.createdAt)>=day.getTime()&&timestampMs(p.createdAt)<next.getTime()).reduce((sum,p)=>sum+(p.amountBdt||0),0);const max=Math.max(1,...Array.from({length:7},(_,j)=>{const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-(6-j));const n=new Date(d);n.setDate(n.getDate()+1);return approvedPayments.filter(p=>timestampMs(p.createdAt)>=d.getTime()&&timestampMs(p.createdAt)<n.getTime()).reduce((a,p)=>a+(p.amountBdt||0),0)}));return <div key={i} className="flex flex-col items-center justify-end h-full gap-1"><span className="text-[10px] text-slate-500">৳{amount}</span><div className="w-full max-w-10 rounded-t-md bg-[#174DAA]" style={{height:`${Math.max(4,amount/max*100)}%`}}/><span className="text-[10px] text-slate-500">{day.toLocaleDateString('bn-BD',{day:'numeric',month:'short'})}</span></div>})}</div></div>
            <div className="grid sm:grid-cols-4 gap-3 mt-5">
              <div className="rounded-xl border p-3"><p className="text-[11px] text-slate-500">সক্রিয় সাবস্ক্রিপশন</p><p className="text-xl font-bold text-emerald-700">{financeSnapshot?.summary.activeSubscriptions ?? activeSubsCount}</p></div>
              <div className="rounded-xl border p-3"><p className="text-[11px] text-slate-500">মেয়াদোত্তীর্ণ</p><p className="text-xl font-bold text-slate-700">{financeSnapshot?.summary.expiredSubscriptions ?? subscriptions.filter(x=>x.status==='expired').length}</p></div>
              <div className="rounded-xl border p-3"><p className="text-[11px] text-slate-500">রিফান্ড রেকর্ড</p><p className="text-xl font-bold text-[#102B59]">{financeSnapshot?.refunds.length ?? 0}</p></div>
              <div className="rounded-xl border p-3"><p className="text-[11px] text-slate-500">Reconciliation Issues</p><p className="text-xl font-bold text-red-700">{financeSnapshot?.issues.length ?? 0}</p></div>
            </div>
            <div className="mt-5 rounded-xl border border-slate-200 p-4">
              <h3 className="font-bold text-sm text-[#102B59] mb-3">Refund Management</h3>
              {!financeSnapshot?.refunds.length ? <p className="text-xs text-slate-500">এখনো কোনো রিফান্ড রেকর্ড নেই।</p> : <div className="space-y-2">{financeSnapshot.refunds.map((refund: any) => <div key={refund.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b last:border-0 pb-2 text-xs"><div><b>{refund.paymentId}</b> · ৳{refund.amountBdt} · <span className="font-semibold">{refund.status}</span><p className="text-slate-500">{refund.reason} {refund.externalRefundReference ? `· Ref: ${refund.externalRefundReference}` : ''}</p></div>{refund.status === 'pending_external_refund' && isAdm && <div className="flex gap-2"><input value={refundReferences[refund.paymentId] || ''} onChange={e => setRefundReferences(prev => ({ ...prev, [refund.paymentId]: e.target.value }))} placeholder="External refund reference" className="min-w-0 px-2 py-1 border rounded"/><button disabled={busy || !refundReferences[refund.paymentId]?.trim()} onClick={() => runAction(() => financeCompleteRefund(refund.paymentId, refundReferences[refund.paymentId]), 'বাহ্যিক রিফান্ড সম্পন্ন হিসেবে রেকর্ড হয়েছে।')} className="rounded bg-emerald-600 px-2 py-1 text-white">Complete</button><button disabled={busy || !refundReferences[refund.paymentId]?.trim()} onClick={() => runAction(() => financeRejectRefund(refund.paymentId, refundReferences[refund.paymentId]), 'রিফান্ড অনুরোধ বাতিল করা হয়েছে।')} className="rounded bg-red-600 px-2 py-1 text-white">Reject</button></div>}</div>)}</div>}
            </div>
            {financeSnapshot?.summary?.packagePerformance && Object.keys(financeSnapshot.summary.packagePerformance).length > 0 && (
              <div className="mt-5 rounded-xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <h3 className="font-bold text-sm text-[#102B59]">Subscription Package Performance</h3>
                  <span className="text-xs font-semibold text-blue-700">নতুন সাবস্ক্রিপশন (৩০ দিন): {financeSnapshot.summary.newSubscriptions30Days ?? 0}</span>
                </div>
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2">
                  {Object.entries(financeSnapshot.summary.packagePerformance).map(([code, stat]) => (
                    <div key={code} className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs">
                      <p className="font-bold text-[#102B59]">{code}</p>
                      <p className="text-slate-600 mt-1">মোট: {stat.count} · সক্রিয়: {stat.activeCount}</p>
                      <p className="font-semibold text-emerald-700 mt-0.5">আয়: ৳{stat.revenueBdt}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="mt-5 rounded-xl border border-slate-200 p-4">
              <h3 className="font-bold text-sm text-[#102B59] mb-3">Payment Reconciliation</h3>
              {!financeSnapshot?.issues.length ? <p className="text-xs text-emerald-700">লোড করা পেমেন্টে কোনো পরিচিত reconciliation issue পাওয়া যায়নি।</p> : <div className="space-y-2">{financeSnapshot.issues.map((issue, index) => <div key={`${issue.type}-${index}`} className="rounded-lg bg-amber-50 p-3 text-xs"><b className={issue.severity==='high'?'text-red-700':'text-amber-800'}>{issue.severity.toUpperCase()} · {issue.type}</b><p className="mt-1 text-slate-700">{issue.message} {issue.transactionId ? `TrxID: ${issue.transactionId}` : ''}</p></div>)}</div>}
              {financeSnapshot?.summary.sampleLimited && <p className="mt-2 text-[11px] text-amber-700">সতর্কতা: রিপোর্টের প্রতিটি ডেটাসেটে সর্বোচ্চ ৫০০টি সাম্প্রতিক রেকর্ড নেওয়া হয়েছে; এটি সম্পূর্ণ হিসাববই নয়।</p>}
            </div>
            <p className="mt-4 text-[11px] text-amber-700 bg-amber-50 rounded-lg p-3">Wallet liability আয় নয়; এটি ব্যবহারকারীদের অবশিষ্ট ক্রেডিটের দায়। CSV ফাইল Excel-এ খোলা যাবে। PDF রিপোর্টে ইংরেজি সারাংশ ব্যবহার করা হয়েছে, কারণ jsPDF-এর ডিফল্ট ফন্ট বাংলা ইউনিকোড সমর্থন করে না।</p>
          </section>
          <section className="bg-white rounded-2xl border border-slate-200 p-5"><h2 className="font-bold text-[#102B59] mb-3">সম্ভাব্য Duplicate Profile Review</h2>{duplicateGroups.length===0?<p className="text-xs text-slate-500">একই User ID, জন্মতারিখ ও লিঙ্গের ভিত্তিতে কোনো সম্ভাব্য ডুপ্লিকেট পাওয়া যায়নি।</p>:duplicateGroups.map((g,i)=><div key={i} className="border-b py-3 text-xs"><b>{g[0].userId}</b> — {g.map(p=>p.profileCode).join(', ')}<span className="ml-2 text-amber-700">ম্যানুয়ালি যাচাই করুন</span></div>)}</section>
        </div>
      )}

      {/* TAB 2: PROFILES MODERATION */}
      {tab === 'profiles' && canMod && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <h2 className="text-base font-bold text-[#102B59]">বায়োডাটা মডারেশন ও ভেরিফিকেশন</h2>
            <div className="relative"><Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400"/><input value={profileSearch} onChange={e=>setProfileSearch(e.target.value)} placeholder="নাম, আইডি, জেলা দিয়ে খুঁজুন" className="pl-9 pr-3 py-2 border rounded-lg text-xs w-64 max-w-full"/></div>
            <div className="inline-flex p-1 bg-[#F4F6FA] rounded-lg">
              {(['all', 'pending', 'approved', 'rejected', 'hidden'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setProfileStatusFilter(st)}
                  className={`px-3 py-1 rounded-md text-xs font-semibold capitalize ${
                    profileStatusFilter === st
                      ? 'bg-white text-[#174DAA] shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {visibleProfiles.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">কোনো বায়োডাটা নেই।</p>
          ) : (
            <div className="space-y-4">
              {visibleProfiles.map((p) => (
                <div
                  key={p.id}
                  className="p-4 rounded-xl border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-bold text-[#174DAA]">{p.profileCode}</span>
                      <span>·</span>
                      <span className="uppercase font-semibold text-[#102B59]">{p.status}</span>
                      <span>·</span>
                      <span>{p.gender === 'male' ? 'পাত্র' : 'পাত্রী'}</span>
                      <span>·</span>
                      <span>{p.age} বছর, {p.district}</span>
                      {p.isVerified && (
                        <>
                          <span>·</span>
                          <span className="text-emerald-700 font-semibold">Verified</span>
                        </>
                      )}
                    </div>
                    <h3 className="text-sm font-bold text-[#102B59]">{p.displayName}</h3>
                    <p className="text-xs text-slate-600 line-clamp-1">
                      {p.education?.highestQualification} · {p.profession}
                    </p>
                    <input
                      type="text"
                      value={rejectReasons[p.id] ?? p.rejectionReason ?? ''}
                      onChange={(e) =>
                        setRejectReasons((prev) => ({ ...prev, [p.id]: e.target.value }))
                      }
                      placeholder="বাতিল বা সংশোধনের কারণ (প্রয়োজনে লিখুন)"
                      className="mt-2 w-full sm:w-80 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenProfile(p)}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-[#102B59]"
                    >
                      বিস্তারিত
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        runAction(
                          () =>
                            adminModerateProfile({
                              profile: p,
                              status: 'approved',
                              isVerified: p.isVerified,
                              actor,
                            }),
                          `প্রোফাইল ${p.profileCode} অনুমোদিত হয়েছে।`
                        )
                      }
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        runAction(
                          () =>
                            adminModerateProfile({
                              profile: p,
                              status: 'approved',
                              isVerified: !p.isVerified,
                              actor,
                            }),
                          `${p.profileCode} ভেরিফিকেশন আপডেট হয়েছে।`
                        )
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#174DAA] text-white text-xs font-semibold hover:bg-[#123B78]"
                    >
                      <BadgeCheck className="w-3.5 h-3.5" />
                      <span>{p.isVerified ? 'Unverify' : 'Verify + Approve'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        runAction(
                          () =>
                            adminModerateProfile({
                              profile: p,
                              status: 'rejected',
                              isVerified: false,
                              rejectionReason: rejectReasons[p.id] || 'তথ্য যাচাইয়ে অসঙ্গতি',
                              actor,
                            }),
                          `প্রোফাইল ${p.profileCode} বাতিল করা হয়েছে।`
                        )
                      }
                      className="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700"
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        runAction(
                          () =>
                            adminModerateProfile({
                              profile: p,
                              status: 'hidden',
                              isVerified: p.isVerified,
                              actor,
                            }),
                          `প্রোফাইল ${p.profileCode} লুকানো হয়েছে।`
                        )
                      }
                      className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                      title="Hide Profile"
                    >
                      <EyeOff className="w-4 h-4" />
                    </button>
                    {isAdm && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          runAction(
                            () => adminDeleteProfile(p, actor),
                            `প্রোফাইল ${p.profileCode} মুছে ফেলা হয়েছে।`
                          )
                        }
                        className="p-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50"
                        title="Delete Profile"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PAYMENTS & WALLET MANAGEMENT */}
      {tab === 'payments' && canFin && (
        <div className="space-y-6">
          {/* Payment Verification Queue */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6">
            <h2 className="text-base font-bold text-[#102B59] mb-4">
              পেমেন্ট যাচাইকরণ (bKash / Nagad / Rocket)
            </h2>
            {payments.length === 0 ? (
              <p className="text-xs text-slate-500">কোনো পেমেন্ট জমা নেই।</p>
            ) : (
              <>
              <div className="mb-3"><input value={paymentSearch} onChange={e=>setPaymentSearch(e.target.value)} placeholder="Transaction ID, email বা status দিয়ে খুঁজুন" className="w-full sm:w-96 px-3 py-2 border rounded-lg text-xs"/></div>
              <div className="space-y-3">
                {payments.filter(pay => `${pay.transactionId} ${pay.userEmail} ${pay.status} ${pay.method}`.toLowerCase().includes(paymentSearch.toLowerCase())).map((pay) => (
                  <div
                    key={pay.id}
                    className="p-4 rounded-xl border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-[#174DAA]">
                          {pay.transactionId}
                        </span>
                        <span>·</span>
                        <span className="uppercase font-semibold">{pay.method}</span>
                        <span>·</span>
                        <span className="font-mono font-bold text-[#102B59]">
                          ৳{pay.amountBdt} → {pay.creditsAmount} ক্রেডিট
                        </span>
                        <span>·</span>
                        <span
                          className={`font-bold uppercase ${
                            pay.status === 'approved'
                              ? 'text-emerald-700'
                              : pay.status === 'rejected'
                                ? 'text-red-600'
                                : 'text-amber-700'
                          }`}
                        >
                          {pay.status}
                        </span>
                      </div>
                      <p className="text-slate-600">
                        ইউজার: {pay.userEmail} · সেন্ডার: <span className="font-mono">{pay.senderNumber}</span> · প্যাকেজ: {pay.packageName}
                      </p>
                      {pay.status === 'pending' && (
                        <input
                          type="text"
                          value={paymentNotes[pay.id] || ''}
                          onChange={(e) =>
                            setPaymentNotes((prev) => ({ ...prev, [pay.id]: e.target.value }))
                          }
                          placeholder="যাচাই নোট (ঐচ্ছিক)"
                          className="mt-1 px-2.5 py-1 rounded-lg border border-slate-200 w-72"
                        />
                      )}
                    </div>

                    {pay.status === 'pending' && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            runAction(
                              () =>
                                financeReviewPayment(pay.id, 'approved', paymentNotes[pay.id] || 'Verified'),
                              pay.purpose === 'subscription' ? `TrxID ${pay.transactionId} অনুমোদিত এবং সাবস্ক্রিপশন চালু হয়েছে।` : `TrxID ${pay.transactionId} অনুমোদিত এবং ওয়ালেটে ${pay.creditsAmount} ক্রেডিট যুক্ত হয়েছে।`
                            )
                          }
                          className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{pay.purpose === 'subscription' ? 'Approve Subscription' : 'Approve & Credit'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            runAction(
                              () =>
                                financeReviewPayment(pay.id, 'rejected', paymentNotes[pay.id] || 'লেনদেন মেলেনি'),
                              `TrxID ${pay.transactionId} বাতিল করা হয়েছে।`
                            )
                          }
                          className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-red-600 text-white font-semibold hover:bg-red-700"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                      </div>
                    )}
                    {pay.status === 'approved' && !pay.refundStatus && (
                      <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
                        <input value={refundReasons[pay.id] || ''} onChange={e => setRefundReasons(prev => ({ ...prev, [pay.id]: e.target.value }))} placeholder="রিফান্ডের কারণ" className="px-2.5 py-2 rounded-lg border border-slate-200 text-xs" />
                        <button type="button" disabled={busy || !refundReasons[pay.id]?.trim()} onClick={() => runAction(() => financeRequestRefund(pay.id, refundReasons[pay.id]), 'রিফান্ড রিকোয়েস্ট তৈরি হয়েছে। বাহ্যিক টাকা ফেরত এখনো সম্পন্ন হয়নি।')} className="px-3 py-2 rounded-lg bg-amber-100 text-amber-900 font-semibold">Refund Request</button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              </>
            )}
          </div>

          {/* Manual Wallet Recharge / Adjustment */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6">
            <h2 className="text-base font-bold text-[#102B59] mb-4">
              ম্যানুয়াল ওয়ালেট রিচার্জ / সমন্বয়
            </h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!manualUid.trim() || !manualReason.trim()) return;
                runAction(
                  () =>
                    financeAdjustWallet(manualUid.trim(), Number(manualAmount), manualDir, manualReason.trim()),
                  'ম্যানুয়াল ওয়ালেট সমন্বয় সম্পন্ন ও লেজারে সংরক্ষিত হয়েছে।'
                ).then(() => setManualReason(''));
              }}
              className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
            >
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#102B59] mb-1">
                  ইউজার UID নির্বাচন বা লিখুন
                </label>
                <input
                  type="text"
                  required
                  list="admin-user-uids"
                  value={manualUid}
                  onChange={(e) => setManualUid(e.target.value)}
                  placeholder="User UID"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono"
                />
                <datalist id="admin-user-uids">
                  {users.map((u) => (
                    <option key={u.uid} value={u.uid}>
                      {u.email} ({u.fullName})
                    </option>
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">ধরন</label>
                <select
                  value={manualDir}
                  onChange={(e) => setManualDir(e.target.value as 'credit' | 'debit')}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                >
                  <option value="credit">ক্রেডিট যোগ (+)</option>
                  <option value="debit">ক্রেডিট কর্তন (-)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">পরিমাণ</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={manualAmount}
                  onChange={(e) => setManualAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono"
                />
              </div>
              <div className="sm:col-span-4">
                <label className="block text-xs font-semibold text-[#102B59] mb-1">কারণ / রেফারেন্স *</label>
                <input
                  type="text"
                  required
                  value={manualReason}
                  onChange={(e) => setManualReason(e.target.value)}
                  placeholder="যেমন: ম্যানুয়াল ব্যাংক ডিপোজিট যাচাইকৃত"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="py-2 px-4 rounded-lg bg-[#174DAA] text-white text-xs font-semibold hover:bg-[#123B78]"
              >
                কার্যকর করুন
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TAB 4: PRICING, PACKAGES & SUBSCRIPTION PLANS */}
      {tab === 'pricing' && (canFin || isAdm) && (
        <div className="space-y-6">
          {/* Recharge Packages */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6">
            <h2 className="text-base font-bold text-[#102B59] mb-4">রিচার্জ প্যাকেজ ব্যবস্থাপনা</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {packages.map((pkg, idx) => (
                <div key={pkg.id} className="p-4 rounded-xl border border-slate-200 space-y-2.5 text-xs">
                  <div className="font-bold text-[#102B59] flex items-center justify-between">
                    <span>{pkg.name} ({pkg.nameBn})</span>
                    <CreditCard className="w-4 h-4 text-[#174DAA]" />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="text-[11px] text-slate-500">মূল্য (৳)</label>
                      <input
                        type="number"
                        value={pkg.priceBdt}
                        onChange={(e) => {
                          const next = [...packages];
                          next[idx] = { ...pkg, priceBdt: Number(e.target.value) };
                          setPackages(next);
                        }}
                        className="w-full px-2 py-1.5 rounded border border-slate-300 font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-500">ক্রেডিট</label>
                      <input
                        type="number"
                        value={pkg.credits}
                        onChange={(e) => {
                          const next = [...packages];
                          next[idx] = { ...pkg, credits: Number(e.target.value) };
                          setPackages(next);
                        }}
                        className="w-full px-2 py-1.5 rounded border border-slate-300 font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-500">বোনাস</label>
                      <input
                        type="number"
                        value={pkg.bonusCredits}
                        onChange={(e) => {
                          const next = [...packages];
                          next[idx] = { ...pkg, bonusCredits: Number(e.target.value) };
                          setPackages(next);
                        }}
                        className="w-full px-2 py-1.5 rounded border border-slate-300 font-mono"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runAction(
                        () => adminSaveRechargePackage(pkg, actor),
                        `প্যাকেজ ${pkg.name} আপডেট হয়েছে।`
                      )
                    }
                    className="w-full py-2 rounded-lg bg-[#174DAA] text-white font-semibold"
                  >
                    সংরক্ষণ করুন
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Subscription Plans */}
          {isAdm && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6">
              <h2 className="text-base font-bold text-[#102B59] mb-4">সাবস্ক্রিপশন প্ল্যান ব্যবস্থাপনা</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {plans.map((pl, idx) => (
                  <div key={pl.code} className="p-4 rounded-xl border border-slate-200 space-y-2.5 text-xs">
                    <div className="font-bold text-[#102B59]">
                      {pl.code} — {pl.nameBn}
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="text-[11px] text-slate-500">মূল্য (৳)</label>
                        <input
                          type="number"
                          value={pl.priceBdt}
                          onChange={(e) => {
                            const next = [...plans];
                            next[idx] = { ...pl, priceBdt: Number(e.target.value) };
                            setPlans(next);
                          }}
                          className="w-full px-2 py-1.5 rounded border border-slate-300 font-mono"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-slate-500">মেয়াদ (দিন)</label>
                        <input
                          type="number"
                          value={pl.durationDays}
                          onChange={(e) => {
                            const next = [...plans];
                            next[idx] = { ...pl, durationDays: Number(e.target.value) };
                            setPlans(next);
                          }}
                          className="w-full px-2 py-1.5 rounded border border-slate-300 font-mono"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-slate-500">আনলক লিমিট</label>
                        <input
                          type="number"
                          value={pl.unlockLimit}
                          onChange={(e) => {
                            const next = [...plans];
                            next[idx] = { ...pl, unlockLimit: Number(e.target.value) };
                            setPlans(next);
                          }}
                          className="w-full px-2 py-1.5 rounded border border-slate-300 font-mono"
                        />
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        runAction(
                          () => adminSaveSubscriptionPlan(pl, actor),
                          `প্ল্যান ${pl.code} আপডেট হয়েছে।`
                        )
                      }
                      className="w-full py-2 rounded-lg bg-[#102B59] text-white font-semibold"
                    >
                      প্ল্যান সংরক্ষণ করুন
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: USERS & RBAC STAFF ROLES */}
      {tab === 'users_roles' && isAdm && (
        <div className="space-y-6">
          {isSuper && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6">
              <h2 className="text-base font-bold text-[#102B59] mb-4">
                স্টাফ ও অ্যাডমিন রোল যুক্ত করুন (Super Admin)
              </h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!roleUid.trim() || !roleEmail.trim()) return;
                  runAction(
                    () =>
                      adminAssignStaffRole({
                        targetUid: roleUid.trim(),
                        targetEmail: roleEmail.trim(),
                        role: roleType,
                        actor,
                      }),
                    `${roleEmail} কে ${roleType} রোল প্রদান করা হয়েছে।`
                  ).then(() => {
                    setRoleUid('');
                    setRoleEmail('');
                  });
                }}
                className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
              >
                <div>
                  <label className="block text-xs font-semibold text-[#102B59] mb-1">UID *</label>
                  <input
                    type="text"
                    required
                    list="admin-user-uids"
                    value={roleUid}
                    onChange={(e) => {
                      const val = e.target.value;
                      setRoleUid(val);
                      const found = users.find((u) => u.uid === val);
                      if (found) setRoleEmail(found.email);
                    }}
                    placeholder="User UID"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#102B59] mb-1">Email *</label>
                  <input
                    type="email"
                    required
                    value={roleEmail}
                    onChange={(e) => setRoleEmail(e.target.value)}
                    placeholder="staff@example.com"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#102B59] mb-1">Role</label>
                  <select
                    value={roleType}
                    onChange={(e) => setRoleType(e.target.value as StaffRole)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                  >
                    <option value="moderator">Moderator (প্রোফাইল রিভিউ)</option>
                    <option value="finance_manager">Finance Manager (ওয়ালেট ও পেমেন্ট)</option>
                    <option value="support_staff">Support Staff (টিকেট)</option>
                    <option value="admin">Admin</option>
                    <option value="super_admin">Super Admin</option>
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="py-2 px-4 rounded-lg bg-[#174DAA] text-white text-xs font-semibold"
                >
                  রোল যুক্ত করুন
                </button>
              </form>

              {roles.length > 0 && (
                <div className="mt-5 pt-4 border-t border-slate-100 space-y-2 text-xs">
                  {roles.map((r) => (
                    <div key={r.uid} className="flex items-center justify-between py-1.5">
                      <span>
                        <strong className="text-[#102B59]">{r.email}</strong> ·{' '}
                        <span className="font-mono text-[#174DAA]">{r.role}</span>
                      </span>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          runAction(
                            () => adminRemoveStaffRole(r.uid, actor),
                            `${r.email} এর স্টাফ রোল বাতিল করা হয়েছে।`
                          )
                        }
                        className="text-red-600 font-semibold hover:underline"
                      >
                        রোল সরান
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* User Directory */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6">
            <div className="flex flex-wrap justify-between items-center gap-3 mb-4"><h2 className="text-base font-bold text-[#102B59]">নিবন্ধিত ইউজার তালিকা ({users.length})</h2><input value={userSearch} onChange={e=>setUserSearch(e.target.value)} placeholder="নাম, ইমেইল বা UID খুঁজুন" className="px-3 py-2 border rounded-lg text-xs w-64"/></div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2 pr-3">নাম</th>
                    <th className="py-2 pr-3">ইমেইল</th>
                    <th className="py-2 pr-3">মোবাইল</th>
                    <th className="py-2 pr-3">UID</th>
                    <th className="py-2 text-right">ওয়ালেট</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.filter(u => `${u.fullName} ${u.email} ${u.uid} ${u.mobile}`.toLowerCase().includes(userSearch.toLowerCase())).map((u) => {
                    const w = wallets.find((x) => x.userId === u.uid);
                    return (
                      <tr key={u.uid}>
                        <td className="py-2.5 pr-3 font-semibold text-[#102B59]">{u.fullName}</td>
                        <td className="py-2.5 pr-3">{u.email}</td>
                        <td className="py-2.5 pr-3 font-mono">{u.mobile || '-'}</td>
                        <td className="py-2.5 pr-3 font-mono text-slate-400">{u.uid}</td>
                        <td className="py-2.5 text-right font-mono font-bold tabular-nums text-[#174DAA]">
                          {w?.balance ?? 0}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: SUPPORT TICKETS & PROFILE REPORTS */}
      {tab === 'tickets_reports' && (canSup || canMod) && (
        <div className="space-y-6">
          {canSup && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6">
              <h2 className="text-base font-bold text-[#102B59] mb-4">
                সাপোর্ট টিকেট ও আলেম পরামর্শ ({tickets.length})
              </h2>
              {tickets.length === 0 ? (
                <p className="text-xs text-slate-500">কোনো টিকেট নেই।</p>
              ) : (
                <div className="space-y-4">
                  {tickets.map((t) => (
                    <div key={t.id} className="p-4 rounded-xl border border-slate-200 text-xs space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-[#102B59]">
                          [{t.category}] {t.subject}
                        </span>
                        <span className="font-mono uppercase text-[#174DAA] font-bold">
                          {t.status}
                        </span>
                      </div>
                      <p className="text-slate-600">{t.message}</p>
                      <p className="text-slate-400">
                        প্রেরক: {t.userName} ({t.userEmail})
                      </p>
                      <textarea
                        rows={2}
                        value={ticketReplies[t.id] ?? t.adminReply ?? ''}
                        onChange={(e) =>
                          setTicketReplies((prev) => ({ ...prev, [t.id]: e.target.value }))
                        }
                        placeholder="উত্তর লিখুন..."
                        className="w-full px-3 py-2 rounded-lg border border-slate-300"
                      />
                      <div className="flex flex-wrap gap-2">
                        {(['in_progress', 'resolved', 'closed'] as TicketStatus[]).map((st) => (
                          <button
                            key={st}
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              runAction(
                                () =>
                                  adminReplySupportTicket({
                                    ticket: t,
                                    status: st,
                                    adminReply: ticketReplies[t.id] ?? t.adminReply ?? '',
                                    actor,
                                  }),
                                `টিকেট স্ট্যাটাস ${st} আপডেট হয়েছে।`
                              )
                            }
                            className="px-3 py-1.5 rounded-lg bg-[#174DAA] text-white font-semibold uppercase text-[11px]"
                          >
                            Save as {st}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {canMod && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6">
              <h2 className="text-base font-bold text-[#102B59] mb-4">
                প্রোফাইল রিপোর্ট ({reports.length})
              </h2>
              {reports.length === 0 ? (
                <p className="text-xs text-slate-500">কোনো রিপোর্ট নেই।</p>
              ) : (
                <div className="space-y-3 text-xs">
                  {reports.map((r) => (
                    <div
                      key={r.id}
                      className="p-4 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <span className="font-mono font-bold text-[#174DAA]">{r.profileCode}</span> ·{' '}
                        <strong className="text-[#102B59]">{r.reason}</strong> ({r.status})
                        <p className="text-slate-600 mt-1">{r.details}</p>
                      </div>
                      {r.status === 'open' && (
                        <div className="flex gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              runAction(
                                () => adminUpdateReportStatus(r.id, 'reviewed', actor),
                                'রিপোর্ট Reviewed চিহ্নিত হয়েছে।'
                              )
                            }
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold"
                          >
                            Reviewed
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              runAction(
                                () => adminUpdateReportStatus(r.id, 'dismissed', actor),
                                'রিপোর্ট Dismissed করা হয়েছে।'
                              )
                            }
                            className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 font-semibold"
                          >
                            Dismiss
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 7: WEBSITE & SEO SETTINGS */}
      {tab === 'settings' && isAdm && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <h2 className="text-base font-bold text-[#102B59] mb-4">
            ওয়েবসাইট, আনলক প্রাইসিং, পেমেন্ট নম্বর ও SEO সেটিংস
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAction(
                () => adminSaveWebsiteSettings(cfg, actor),
                'ওয়েবসাইট সেটিংস ও আনলক প্রাইসিং সফলভাবে সংরক্ষিত হয়েছে।'
              );
            }}
            className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs"
          >
            <div>
              <label className="block font-semibold text-[#102B59] mb-1">Official WhatsApp (digits)</label>
              <input
                type="text"
                value={cfg.officialWhatsapp}
                onChange={(e) => setCfg({ ...cfg, officialWhatsapp: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#102B59] mb-1">Support Email</label>
              <input
                type="email"
                value={cfg.supportEmail}
                onChange={(e) => setCfg({ ...cfg, supportEmail: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#102B59] mb-1">Detailed Unlock Credits</label>
              <input
                type="number"
                value={cfg.detailedUnlockCredits}
                onChange={(e) =>
                  setCfg({ ...cfg, detailedUnlockCredits: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#102B59] mb-1">Complete Biodata Credits</label>
              <input
                type="number"
                value={cfg.completeUnlockCredits}
                onChange={(e) =>
                  setCfg({ ...cfg, completeUnlockCredits: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#102B59] mb-1">PDF Download Credits</label>
              <input
                type="number"
                value={cfg.pdfDownloadCredits}
                onChange={(e) => setCfg({ ...cfg, pdfDownloadCredits: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#102B59] mb-1">bKash Payment Number</label>
              <input
                type="text"
                value={cfg.bkashNumber}
                onChange={(e) => setCfg({ ...cfg, bkashNumber: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#102B59] mb-1">Nagad Payment Number</label>
              <input
                type="text"
                value={cfg.nagadNumber}
                onChange={(e) => setCfg({ ...cfg, nagadNumber: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#102B59] mb-1">Rocket Payment Number</label>
              <input
                type="text"
                value={cfg.rocketNumber}
                onChange={(e) => setCfg({ ...cfg, rocketNumber: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-[#102B59] mb-1">SEO Title</label>
              <input
                type="text"
                value={cfg.seoTitle}
                onChange={(e) => setCfg({ ...cfg, seoTitle: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-[#102B59] mb-1">SEO Meta Description</label>
              <textarea
                rows={2}
                value={cfg.seoDescription}
                onChange={(e) => setCfg({ ...cfg, seoDescription: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={busy}
                className="px-6 py-2.5 rounded-xl bg-[#174DAA] text-white font-bold hover:bg-[#123B78]"
              >
                সকল সেটিংস সংরক্ষণ করুন
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 8: IMMUTABLE AUDIT LOGS */}
      {tab === 'audit' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <h2 className="text-base font-bold text-[#102B59] mb-4">
            ইমমিউটেবল অ্যাডমিন অডিট লগ ({auditLogs.length})
          </h2>
          {auditLogs.length === 0 ? (
            <p className="text-xs text-slate-500">কোনো অডিট লগ নেই।</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2 pr-3">Actor</th>
                    <th className="py-2 pr-3">Role</th>
                    <th className="py-2 pr-3">Action</th>
                    <th className="py-2">Summary</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-2 pr-3 font-medium text-[#102B59]">{log.actorEmail}</td>
                      <td className="py-2 pr-3 font-mono text-[#174DAA]">{log.actorRole}</td>
                      <td className="py-2 pr-3 font-mono">{log.action}</td>
                      <td className="py-2 text-slate-600">{log.summary}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const KpiBox: React.FC<{ label: string; value: string; highlight?: boolean }> = ({
  label,
  value,
  highlight,
}) => (
  <div
    className={`rounded-2xl border p-4 ${
      highlight
        ? 'bg-[#102B59] text-white border-[#102B59]'
        : 'bg-white text-[#102B59] border-slate-200'
    }`}
  >
    <p className={`text-xs ${highlight ? 'text-[#FFC928]' : 'text-slate-500'}`}>{label}</p>
    <p className="text-2xl font-mono font-bold tabular-nums mt-1">{value}</p>
  </div>
);
