import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BadgeCheck, CheckCircle2, Crown, FilePenLine, HeartHandshake, RefreshCw, Search, ShieldCheck, Users, UserRoundCheck, XCircle } from 'lucide-react';
import type { BiodataProfile, StaffRole, UserAccount } from '../types';
import { createIntelligenceItem, fetchIntelligenceItems, updateIntelligenceItem, type IntelligenceCollection } from '../services/adminIntelligenceApi';

type RecordItem = Record<string, any> & { id: string };
type Props = {
  users: UserAccount[];
  profiles: BiodataProfile[];
  staffRole: StaffRole;
  currentUserId: string;
  onModerateProfile: (profile: BiodataProfile, verified: boolean) => Promise<void>;
  onRefresh: () => Promise<void>;
};

const sections: Array<{ id: IntelligenceCollection | 'user-management'; label: string; icon: React.ElementType }> = [
  { id: 'verification_cases', label: 'ভেরিফিকেশন', icon: ShieldCheck },
  { id: 'marriage_proposals', label: 'বিয়ের প্রস্তাব', icon: HeartHandshake },
  { id: 'guardian_records', label: 'অভিভাবক', icon: Users },
  { id: 'profile_correction_requests', label: 'প্রোফাইল সংশোধন', icon: FilePenLine },
  { id: 'featured_profiles', label: 'Featured Profiles', icon: Crown },
  { id: 'user-management', label: 'ইউজার ম্যানেজমেন্ট', icon: UserRoundCheck },
];
const labelForStatus: Record<string, string> = { pending: 'অপেক্ষমাণ', approved: 'অনুমোদিত', rejected: 'বাতিল', in_review: 'পর্যালোচনায়', accepted: 'গৃহীত', declined: 'প্রত্যাখ্যাত', withdrawn: 'প্রত্যাহার', active: 'সক্রিয়', inactive: 'নিষ্ক্রিয়', resolved: 'সমাধান' };
const statusClass = (status: string) => ['approved', 'accepted', 'active', 'resolved'].includes(status) ? 'bg-emerald-50 text-emerald-700' : ['rejected', 'declined', 'inactive'].includes(status) ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700';

export const AdminIntelligencePanel: React.FC<Props> = ({ users, profiles, staffRole, currentUserId, onModerateProfile, onRefresh }) => {
  const [section, setSection] = useState<IntelligenceCollection | 'user-management'>('verification_cases');
  const [records, setRecords] = useState<Record<IntelligenceCollection, RecordItem[]>>({ verification_cases: [], marriage_proposals: [], guardian_records: [], profile_correction_requests: [], featured_profiles: [], users: [] });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState('');
  const [profileId, setProfileId] = useState('');
  const [userId, setUserId] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [guardianRelation, setGuardianRelation] = useState('পিতা');
  const [message, setMessage] = useState('');
  const [requestedChanges, setRequestedChanges] = useState('');
  const [featuredEnds, setFeaturedEnds] = useState('');

  const isAdmin = staffRole === 'super_admin' || staffRole === 'admin';
  const canWrite = isAdmin || staffRole === 'moderator';
  const visibleSections = sections.filter(item => isAdmin || !['guardian_records', 'user-management'].includes(item.id));

  const load = useCallback(async () => {
    if (section === 'user-management') return;
    setLoading(true);
    try {
      const data = await fetchIntelligenceItems<RecordItem>(section, 100);
      setRecords(prev => ({ ...prev, [section]: data }));
    } catch (error: any) {
      setNotice(error?.message || 'ডেটা লোড করা যায়নি।');
    } finally { setLoading(false); }
  }, [section]);
  useEffect(() => { void load(); }, [load]);

  const activeProfiles = useMemo(() => profiles.filter(p => p.status === 'approved'), [profiles]);
  const duplicateGroups = useMemo(() => {
    const groups = profiles.reduce<Record<string, BiodataProfile[]>>((acc, p) => { const key = `${p.userId}|${p.dateOfBirth}|${p.gender}`; (acc[key] ||= []).push(p); return acc; }, {});
    return Object.values(groups).filter(group => group.length > 1);
  }, [profiles]);
  const visibleUsers = useMemo(() => users.filter(u => `${u.fullName} ${u.email} ${u.mobile} ${u.uid}`.toLowerCase().includes(search.toLowerCase())), [users, search]);
  const visibleRecords = useMemo(() => (records[section as IntelligenceCollection] || []).filter(r => JSON.stringify(r).toLowerCase().includes(search.toLowerCase())), [records, section, search]);

  const create = async (collection: IntelligenceCollection, data: Record<string, unknown>, success: string) => {
    setSaving(true); setNotice('');
    try {
      await createIntelligenceItem(collection, data);
      setNotice(success); setProfileId(''); setUserId(''); setGuardianName(''); setGuardianPhone(''); setMessage(''); setRequestedChanges('');
      await Promise.all([load(), onRefresh()]);
    } catch (error: any) { setNotice(error?.message || 'সংরক্ষণ করা যায়নি।'); }
    finally { setSaving(false); }
  };
  const update = async (collection: IntelligenceCollection, id: string, data: Record<string, unknown>, success: string) => {
    setSaving(true); setNotice('');
    try { await updateIntelligenceItem(collection, id, data); setNotice(success); await Promise.all([load(), onRefresh()]); }
    catch (error: any) { setNotice(error?.message || 'আপডেট করা যায়নি।'); }
    finally { setSaving(false); }
  };
  const updateUser = async (uid: string, data: Record<string, unknown>) => {
    setSaving(true); setNotice('');
    try { await updateIntelligenceItem('users' as IntelligenceCollection, uid, data); setNotice('ইউজার অ্যাকাউন্ট আপডেট হয়েছে।'); await onRefresh(); }
    catch (error: any) { setNotice(error?.message || 'ইউজার আপডেট করা যায়নি।'); }
    finally { setSaving(false); }
  };

  return <section className="space-y-5">
    <div className="rounded-2xl bg-gradient-to-r from-[#102B59] to-[#174DAA] text-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="text-xs text-[#FFC928] font-bold tracking-wider">ADMIN INTELLIGENCE</p><h2 className="text-xl sm:text-2xl font-bold mt-1">সদস্য ও বিবাহ ব্যবস্থাপনা কেন্দ্র</h2><p className="text-xs text-blue-100 mt-1">যাচাইকরণ, প্রস্তাব, অভিভাবক, সংশোধন, Featured এবং ইউজার নিয়ন্ত্রণ</p></div>
        <button onClick={() => section === 'user-management' ? onRefresh() : load()} disabled={loading || saving} className="inline-flex items-center gap-2 rounded-xl bg-white/10 border border-white/20 px-3 py-2 text-xs font-semibold"><RefreshCw size={14} className={loading ? 'animate-spin' : ''}/> রিফ্রেশ</button>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 mt-5">
        {visibleSections.map(item => { const Icon = item.icon; return <button key={item.id} onClick={() => { setSection(item.id); setSearch(''); setNotice(''); }} className={`rounded-xl px-3 py-3 text-left text-xs font-semibold border transition ${section === item.id ? 'bg-[#FFC928] text-[#102B59] border-[#FFC928]' : 'bg-white/10 text-white border-white/15 hover:bg-white/20'}`}><Icon size={17} className="mb-2"/>{item.label}</button>; })}
      </div>
    </div>

    {notice && <div className="rounded-xl border border-blue-200 bg-blue-50 text-blue-800 px-4 py-3 text-xs">{notice}</div>}
    <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
      <div><h3 className="font-bold text-[#102B59]">{visibleSections.find(s => s.id === section)?.label}</h3><p className="text-xs text-slate-500 mt-1">{section === 'user-management' ? `${users.length} জন ইউজার` : `${visibleRecords.length}টি রেকর্ড`}</p></div>
      <div className="relative"><Search size={15} className="absolute left-3 top-2.5 text-slate-400"/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="নাম, আইডি, ফোন বা স্ট্যাটাস খুঁজুন" className="w-full sm:w-80 rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-xs"/></div>
    </div>

    {section === 'verification_cases' && <>
      <div className="grid sm:grid-cols-4 gap-3"><MiniStat label="মোট প্রোফাইল" value={profiles.length}/><MiniStat label="ভেরিফাইড" value={profiles.filter(p => p.isVerified).length}/><MiniStat label="যাচাই অপেক্ষমাণ" value={profiles.filter(p => p.status === 'pending' || !p.isVerified).length}/><MiniStat label="সম্ভাব্য ডুপ্লিকেট গ্রুপ" value={duplicateGroups.length}/></div>
      {duplicateGroups.length > 0 && <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 space-y-2"><h4 className="text-sm font-bold text-amber-900">সম্ভাব্য Duplicate Profile — ম্যানুয়াল যাচাই প্রয়োজন</h4>{duplicateGroups.map((group, i) => <div key={i} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white p-3 border border-amber-100"><div className="text-xs"><b>{group.map(p => p.profileCode).join(' / ')}</b><p className="text-slate-500 mt-1">একই User ID, জন্মতারিখ ও Gender — এটি স্বয়ংক্রিয়ভাবে জালিয়াতি প্রমাণ করে না।</p></div>{canWrite && <button disabled={saving} onClick={() => void create('verification_cases', { profileId: group[0].id, userId: group[0].userId, status: 'in_review', notes: `সম্ভাব্য ডুপ্লিকেট: ${group.map(p => p.profileCode).join(', ')}`, priority: 'high' }, 'ডুপ্লিকেট যাচাই কেস তৈরি হয়েছে।')} className="action-blue">যাচাই কেস তৈরি</button>}</div>)}</div>}
      {canWrite && <FormCard title="নতুন ভেরিফিকেশন কেস তৈরি"><select value={profileId} onChange={e => setProfileId(e.target.value)} className="field"><option value="">প্রোফাইল নির্বাচন করুন</option>{profiles.map(p => <option key={p.id} value={p.id}>{p.profileCode} — {p.displayName}</option>)}</select><input value={message} onChange={e => setMessage(e.target.value)} placeholder="যাচাই নোট / প্রয়োজনীয় ডকুমেন্ট" className="field"/><button disabled={!profileId || saving} onClick={() => { const p = profiles.find(x => x.id === profileId); if (p) void create('verification_cases', { profileId: p.id, userId: p.userId, status: 'pending', notes: message, priority: 'normal' }, 'ভেরিফিকেশন কেস তৈরি হয়েছে।'); }} className="primary">কেস তৈরি করুন</button></FormCard>}
      <div className="space-y-3">{profiles.filter(p => `${p.profileCode} ${p.displayName} ${p.district} ${p.userId}`.toLowerCase().includes(search.toLowerCase())).map(p => <div key={p.id} className="record"><div className="min-w-0"><div className="flex flex-wrap gap-2 items-center"><b className="text-[#174DAA]">{p.profileCode}</b><Status value={p.isVerified ? 'approved' : p.status}/></div><p className="font-bold text-sm text-[#102B59] mt-1">{p.displayName}</p><p className="text-xs text-slate-500">{p.age} বছর · {p.district} · {p.profession}</p></div><div className="flex flex-wrap gap-2">{canWrite && <button disabled={saving} onClick={() => void onModerateProfile(p, !p.isVerified).then(() => setNotice(p.isVerified ? 'ভেরিফিকেশন প্রত্যাহার হয়েছে।' : 'প্রোফাইল ভেরিফাইড হয়েছে।')).catch(e => setNotice(e.message))} className="action-blue"><BadgeCheck size={14}/>{p.isVerified ? 'Unverify' : 'Verify'}</button>}<span className="text-[11px] text-slate-400 self-center">{p.isVerified ? 'পরিচয় যাচাইকৃত' : 'যাচাই বাকি'}</span></div></div>)}</div>
      {visibleRecords.map(r => <RecordCard key={r.id} item={r} onUpdate={(data) => update('verification_cases', r.id, data, 'ভেরিফিকেশন আপডেট হয়েছে।')} saving={saving} canWrite={canWrite}/>) }
    </>}

    {section === 'marriage_proposals' && <>
      {canWrite && <FormCard title="বিয়ের প্রস্তাব রেকর্ড"><input value={userId} onChange={e => setUserId(e.target.value)} placeholder="প্রস্তাবদাতার User ID" className="field"/><input value={profileId} onChange={e => setProfileId(e.target.value)} placeholder="যে Profile-এ প্রস্তাব (Profile ID)" className="field"/><textarea value={message} onChange={e => setMessage(e.target.value)} placeholder="প্রস্তাবের বার্তা / নোট" className="field" rows={2}/><button disabled={!userId || !profileId || saving} onClick={() => void create('marriage_proposals', { userId, targetProfileId: profileId, message, status: 'pending' }, 'বিয়ের প্রস্তাব সংরক্ষিত হয়েছে।')} className="primary">প্রস্তাব সংরক্ষণ</button></FormCard>}
      <RecordList items={visibleRecords} saving={saving} canWrite={canWrite} onUpdate={(r, d) => update('marriage_proposals', r.id, d, 'প্রস্তাবের অবস্থা আপডেট হয়েছে।')}/>
    </>}

    {section === 'guardian_records' && <>
      {canWrite && <FormCard title="অভিভাবকের তথ্য যোগ করুন"><input value={userId} onChange={e => setUserId(e.target.value)} placeholder="সদস্যের User ID" className="field"/><input value={guardianName} onChange={e => setGuardianName(e.target.value)} placeholder="অভিভাবকের নাম" className="field"/><input value={guardianPhone} onChange={e => setGuardianPhone(e.target.value)} placeholder="অভিভাবকের ফোন" className="field"/><select value={guardianRelation} onChange={e => setGuardianRelation(e.target.value)} className="field"><option>পিতা</option><option>মাতা</option><option>ভাই</option><option>বোন</option><option>অন্যান্য</option></select><button disabled={!userId || !guardianName || !guardianPhone || saving} onClick={() => void create('guardian_records', { userId, guardianName, guardianPhone, guardianRelation, status: 'pending' }, 'অভিভাবকের তথ্য সংরক্ষিত হয়েছে।')} className="primary">তথ্য সংরক্ষণ</button></FormCard>}
      <div className="space-y-3">{visibleRecords.length ? visibleRecords.map(r => r.source === 'private_profile' ? <GuardianPrivateCard key={r.id} item={r} saving={saving} canWrite={isAdmin} onSave={data => update('guardian_records', r.id, data, 'প্রোফাইলের অভিভাবক তথ্য আপডেট হয়েছে।')}/> : <RecordCard key={r.id} item={r} saving={saving} canWrite={canWrite} onUpdate={data => update('guardian_records', r.id, data, 'অভিভাবকের রেকর্ড আপডেট হয়েছে।')}/>) : <EmptyRecords/>}</div>
    </>}

    {section === 'profile_correction_requests' && <>
      {canWrite && <FormCard title="প্রোফাইল সংশোধনের আবেদন"><input value={profileId} onChange={e => setProfileId(e.target.value)} placeholder="Profile ID" className="field"/><input value={userId} onChange={e => setUserId(e.target.value)} placeholder="User ID" className="field"/><textarea value={requestedChanges} onChange={e => setRequestedChanges(e.target.value)} placeholder="কোন তথ্য কীভাবে সংশোধন করতে হবে লিখুন" className="field" rows={3}/><button disabled={!profileId || !requestedChanges || saving} onClick={() => void create('profile_correction_requests', { profileId, userId, requestedChanges, status: 'pending' }, 'সংশোধনের আবেদন তৈরি হয়েছে।')} className="primary">আবেদন জমা করুন</button></FormCard>}
      <div className="space-y-3">{visibleRecords.length ? visibleRecords.map(r => <CorrectionCard key={r.id} item={r} saving={saving} canWrite={canWrite} onUpdate={d => update('profile_correction_requests', r.id, d, 'সংশোধনের আবেদন আপডেট হয়েছে।')}/>) : <EmptyRecords/>}</div>
    </>}

    {section === 'featured_profiles' && <>
      {canWrite && <FormCard title="Featured Profile নির্বাচন"><select value={profileId} onChange={e => setProfileId(e.target.value)} className="field"><option value="">অনুমোদিত প্রোফাইল নির্বাচন</option>{activeProfiles.map(p => <option key={p.id} value={p.id}>{p.profileCode} — {p.displayName}</option>)}</select><label className="text-xs text-slate-500">Featured থাকার শেষ তারিখ</label><input type="date" value={featuredEnds} onChange={e => setFeaturedEnds(e.target.value)} className="field"/><button disabled={!profileId || !featuredEnds || saving} onClick={() => void create('featured_profiles', { profileId, status: 'active', isActive: true, endsAt: new Date(`${featuredEnds}T23:59:59`).toISOString() }, 'Featured Profile যুক্ত হয়েছে।')} className="primary">Featured করুন</button></FormCard>}
      <RecordList items={visibleRecords} saving={saving} canWrite={canWrite} onUpdate={(r, d) => update('featured_profiles', r.id, { ...d, ...(d.status === 'rejected' ? { isActive: false } : d.status === 'approved' ? { isActive: true } : {}) }, 'Featured Profile আপডেট হয়েছে.')}/>
    </>}

    {section === 'user-management' && <>
      {!isAdmin && <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">ইউজার অ্যাকাউন্ট সক্রিয়/নিষ্ক্রিয় ও প্রাইভেসি নিয়ন্ত্রণ শুধু Admin বা Super Admin করতে পারবেন।</div>}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3"><MiniStat label="মোট ইউজার" value={users.length}/><MiniStat label="সক্রিয়" value={users.filter(u => u.isActive).length}/><MiniStat label="নিষ্ক্রিয়" value={users.filter(u => !u.isActive).length}/><MiniStat label="প্রাইভেট" value={users.filter(u => u.privacyHideProfile).length}/></div>
      <div className="space-y-3">{visibleUsers.map(u => <div key={u.uid} className="record"><div className="min-w-0"><p className="font-bold text-sm text-[#102B59]">{u.fullName}</p><p className="text-xs text-slate-500">{u.email} · {u.mobile || 'ফোন নেই'}</p><p className="text-[11px] text-slate-400 font-mono mt-1">{u.uid}</p><div className="flex gap-2 mt-2"><Status value={u.isActive ? 'active' : 'inactive'}/><Status value={u.privacyHideProfile ? 'private' : 'public'}/></div></div><div className="flex flex-wrap gap-2">{isAdmin && <><button disabled={saving || u.uid === currentUserId} title={u.uid === currentUserId ? 'নিজের অ্যাকাউন্ট Suspend করা যাবে না' : ''} onClick={() => void updateUser(u.uid, { isActive: !u.isActive })} className={u.isActive ? 'action-red' : 'action-green'}>{u.isActive ? <XCircle size={14}/> : <CheckCircle2 size={14}/>} {u.isActive ? 'Suspend' : 'Activate'}</button></>}</div></div>)}</div>
    </>}
    {loading && <div className="text-center text-xs text-slate-500 py-4">ডেটা লোড হচ্ছে…</div>}
  </section>;
};

const MiniStat = ({ label, value }: { label: string; value: number }) => <div className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-xs text-slate-500">{label}</p><p className="text-2xl font-bold text-[#102B59] mt-1">{value}</p></div>;
const FormCard = ({ title, children }: { title: string; children: React.ReactNode }) => <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5"><h4 className="font-bold text-sm text-[#102B59] mb-3">{title}</h4><div className="grid sm:grid-cols-2 gap-3">{children}</div></div>;
const Status = ({ value }: { value: string }) => <span className={`inline-flex rounded-full px-2 py-1 text-[10px] font-bold ${statusClass(value)}`}>{labelForStatus[value] || value}</span>;
const RecordCard = ({ item, onUpdate, saving, canWrite }: { item: RecordItem; onUpdate: (d: Record<string, unknown>) => void; saving: boolean; canWrite: boolean }) => <div className="record"><div className="min-w-0"><p className="font-semibold text-sm text-[#102B59]">{item.profileId || item.targetProfileId || item.guardianName || item.userId || item.id}</p><p className="text-xs text-slate-500 mt-1">{item.notes || item.message || item.requestedChanges || item.guardianPhone || 'বিস্তারিত নোট নেই'}</p><Status value={item.status || 'pending'}/></div>{canWrite && <div className="flex flex-wrap gap-2"><button disabled={saving} onClick={() => onUpdate({ status: 'approved' })} className="action-green">Approve</button><button disabled={saving} onClick={() => onUpdate({ status: 'rejected' })} className="action-red">Reject</button></div>}</div>;
const RecordList = ({ items, onUpdate, saving, canWrite }: { items: RecordItem[]; onUpdate: (r: RecordItem, d: Record<string, unknown>) => void; saving: boolean; canWrite: boolean }) => <div className="space-y-3">{items.length ? items.map(item => <RecordCard key={item.id} item={item} onUpdate={d => onUpdate(item, d)} saving={saving} canWrite={canWrite}/>) : <EmptyRecords/>}</div>;
const EmptyRecords = () => <p className="text-center text-xs text-slate-500 py-8 rounded-xl border border-dashed border-slate-300">এখনো কোনো রেকর্ড নেই।</p>;
const CorrectionCard = ({ item, saving, canWrite, onUpdate }: { item: RecordItem; saving: boolean; canWrite: boolean; onUpdate: (d: Record<string, unknown>) => void }) => { const [corrected, setCorrected] = useState(String(item.correctedValues || '')); return <div className="record"><div className="min-w-0 flex-1"><p className="font-semibold text-sm text-[#102B59]">{item.profileId || item.id}</p><p className="text-xs text-slate-500 mt-1">আবেদন: {item.requestedChanges || 'বিস্তারিত নেই'}</p><Status value={item.status || 'pending'}/>{canWrite && <textarea value={corrected} onChange={e => setCorrected(e.target.value)} placeholder='সংশোধিত তথ্য JSON: {"district":"ঢাকা","profession":"শিক্ষক"}' rows={3} className="field mt-2"/>}</div>{canWrite && <div className="flex flex-wrap gap-2"><button disabled={saving || !corrected.trim()} onClick={() => onUpdate({ correctedValues: corrected, status: 'resolved' })} className="action-green">প্রোফাইলে প্রয়োগ ও সম্পন্ন</button><button disabled={saving} onClick={() => onUpdate({ status: 'rejected' })} className="action-red">Reject</button></div>}</div>; };

const GuardianPrivateCard = ({ item, saving, canWrite, onSave }: { item: RecordItem; saving: boolean; canWrite: boolean; onSave: (data: Record<string, unknown>) => void }) => {
  const [name, setName] = useState(String(item.guardianName || ''));
  const [phone, setPhone] = useState(String(item.guardianPhone || ''));
  const [relation, setRelation] = useState(String(item.guardianRelation || ''));
  return <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3"><div><p className="font-bold text-sm text-[#102B59]">{item.profileCode || item.profileId} · {item.displayName || 'সদস্যের প্রোফাইল'}</p><p className="text-[11px] text-slate-500">বিদ্যমান Private Profile Details · User ID: {item.userId}</p></div><div className="grid sm:grid-cols-3 gap-2"><input value={name} onChange={e => setName(e.target.value)} className="field" placeholder="অভিভাবকের নাম"/><input value={phone} onChange={e => setPhone(e.target.value)} className="field" placeholder="ফোন নম্বর"/><input value={relation} onChange={e => setRelation(e.target.value)} className="field" placeholder="সম্পর্ক"/></div>{canWrite && <div className="flex justify-end"><button disabled={saving || !name.trim() || !phone.trim()} onClick={() => onSave({ guardianName: name, guardianPhone: phone, guardianRelation: relation })} className="primary">অভিভাবকের তথ্য সংরক্ষণ</button></div>}</div>;
};
