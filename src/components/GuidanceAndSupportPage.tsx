import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  HelpCircle,
  MessageCircle,
  Send,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ISLAMIC_GUIDANCE_TOPICS } from '../constants/bangladesh';
import { buildWhatsappContactUrl } from '../lib/matching';
import { createSupportTicket, fetchUserSupportTickets } from '../services/db';
import type { SupportTicket, TicketCategory } from '../types';

const GUIDANCE_IMG = '/src/assets/images/guidance_quran_calligraphy_1796733097493.jpg';

interface GuidanceAndSupportPageProps {
  mode: 'guidance' | 'support';
  onSwitchMode: (mode: 'guidance' | 'support') => void;
  onOpenAuth: () => void;
  cmsGuidance?: Array<{id:string;title:string;summary?:string;content:string;references?:string;category?:string}>;
}

export const GuidanceAndSupportPage: React.FC<GuidanceAndSupportPageProps> = ({
  mode,
  onSwitchMode,
  onOpenAuth,
  cmsGuidance = [],
}) => {
  const { user, account, settings } = useAuth();
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [category, setCategory] = useState<TicketCategory>('alim_guidance');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (user && mode === 'support') {
      fetchUserSupportTickets(user.uid).then(setTickets);
    }
  }, [user, mode]);

  const wa = buildWhatsappContactUrl('SUPPORT-HELPDESK', settings.officialWhatsapp, null);

  const handleSubmitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onOpenAuth();
      return;
    }
    if (subject.trim().length < 3 || message.trim().length < 5) {
      setNotice({ type: 'err', text: 'বিষয় এবং বিস্তারিত বার্তা সঠিকভাবে লিখুন।' });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      await createSupportTicket({
        uid: user.uid,
        userName: account?.fullName || user.displayName || 'Member',
        userEmail: user.email || '',
        category,
        subject: subject.trim(),
        message: message.trim(),
      });
      setSubject('');
      setMessage('');
      const refreshed = await fetchUserSupportTickets(user.uid);
      setTickets(refreshed);
      setNotice({
        type: 'ok',
        text: 'আপনার টিকেট / পরামর্শ আবেদন সফলভাবে জমা হয়েছে। আমাদের সাপোর্ট টিম বা আলেম প্যানেল দ্রুত উত্তর দেবেন।',
      });
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'টিকেট জমা দেওয়া যায়নি।' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 lg:pb-12">
      {/* Mode Switch Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <p className="text-xs font-semibold text-[#174DAA] mb-1">
            {mode === 'guidance' ? 'কুরআন ও সুন্নাহর দিকনির্দেশনা' : 'কাস্টমার সাপোর্ট ও আলেম পরামর্শ'}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#102B59]">
            {mode === 'guidance'
              ? 'ইসলামিক বিবাহ নির্দেশনা ও শরিয়াহ নীতিমালা'
              : 'সাপোর্ট টিকেট, অভিযোগ ও যোগ্য আলেমের পরামর্শ'}
          </h1>
        </div>
        <div className="inline-flex p-1 bg-white border border-slate-200 rounded-xl shrink-0">
          <button
            type="button"
            onClick={() => onSwitchMode('guidance')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold ${
              mode === 'guidance'
                ? 'bg-[#174DAA] text-white'
                : 'text-slate-600 hover:text-[#102B59]'
            }`}
          >
            ইসলামিক গাইডলাইন
          </button>
          <button
            type="button"
            onClick={() => onSwitchMode('support')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold ${
              mode === 'support'
                ? 'bg-[#174DAA] text-white'
                : 'text-slate-600 hover:text-[#102B59]'
            }`}
          >
            সাপোর্ট ও পরামর্শ
          </button>
        </div>
      </div>

      {mode === 'guidance' ? (
        <div className="space-y-6">
          {/* Featured Editorial Banner */}
          <div className="bg-[#102B59] text-white rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
            <div className="lg:col-span-7 p-7 sm:p-9 flex flex-col justify-center">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#FFC928] mb-2">
                <BookOpen className="w-4 h-4" />
                <span>শরিয়াহ ও সুন্নাহ ভিত্তিক বিবাহ</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold leading-snug">
                বিবাহ কেবল জাগতিক সম্পর্ক নয় — এটি ইবাদত, আমানত ও জান্নাতের পথের সহযাত্রা
              </h2>
              <p className="mt-3 text-sm text-slate-200 leading-relaxed">
                রেজা সুন্নাহ নিকাহ-এ আমরা কোনো প্রতারণামূলক বা পূর্বপরিকল্পিত হিল্লা/হালালা বিয়ের
                সুযোগ রাখি না। তালাকপ্রাপ্ত বা বিধবা বোনদের এবং দ্বিতীয় বিবাহে আগ্রহীদের ক্ষেত্রে
                পূর্ণ শরিয়াহ স্বচ্ছতা ও যোগ্য আলেমের দিকনির্দেশনা নিশ্চিত করা হয়।
              </p>
              <div className="mt-5">
                <button
                  type="button"
                  onClick={() => {
                    setCategory('alim_guidance');
                    onSwitchMode('support');
                  }}
                  className="px-5 py-2.5 rounded-xl bg-[#FFC928] text-[#102B59] text-xs font-bold hover:bg-[#FFD43B]"
                >
                  যোগ্য আলেমের পরামর্শের জন্য প্রশ্ন করুন
                </button>
              </div>
            </div>
            <div className="lg:col-span-5 min-h-[220px]">
              <img
                src={GUIDANCE_IMG}
                alt="ইসলামিক বিবাহ নির্দেশনা"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          {cmsGuidance.length > 0 && <div className="grid grid-cols-1 md:grid-cols-2 gap-6">{cmsGuidance.map(article=><article key={article.id} className="rounded-2xl border border-slate-200 bg-white p-6"><p className="text-[10px] font-bold uppercase tracking-wider text-[#B7791F]">{article.category||'ইসলামিক নির্দেশনা'}</p><h3 className="mt-1 text-base font-bold text-[#102B59]">{article.title}</h3>{article.summary&&<p className="mt-3 text-sm text-slate-600">{article.summary}</p>}<p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-700">{article.content}</p>{article.references&&<p className="mt-3 text-[11px] text-slate-500">সূত্র: {article.references}</p>}</article>)}</div>}
          {/* 6 Guidance Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {ISLAMIC_GUIDANCE_TOPICS.map((topic) => (
              <article
                key={topic.id}
                className={`rounded-2xl border p-6 ${
                  topic.id === 'shariah-policy'
                    ? 'bg-amber-50/70 border-amber-200'
                    : 'bg-white border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-base font-bold text-[#102B59]">{topic.title}</h3>
                  {topic.id === 'shariah-policy' && (
                    <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0" />
                  )}
                </div>
                <p
                  dir="rtl"
                  className="mt-3 text-right text-base font-semibold text-[#174DAA] leading-loose bg-[#F4F6FA] px-4 py-2.5 rounded-xl"
                >
                  {topic.arabicQuote}
                </p>
                <p className="mt-1.5 text-[11px] text-slate-500 text-right">{topic.reference}</p>
                <p className="mt-3 text-sm text-slate-700 leading-relaxed">{topic.summary}</p>
                <ul className="mt-3 space-y-2 text-xs text-slate-600">
                  {topic.points.map((pt, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-[#174DAA] font-bold">•</span>
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Ticket Submission Form */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8">
            <h2 className="text-lg font-bold text-[#102B59] mb-1">
              সাপোর্ট টিকেট / আলেম পরামর্শ আবেদন
            </h2>
            <p className="text-xs text-slate-500 mb-5">
              পেমেন্ট সমস্যা, প্রোফাইল সমস্যা, অ্যাকাউন্ট সহায়তা, অভিযোগ বা শরিয়াহ মাসআলা জানতে
              ফর্মটি পূরণ করুন।
            </p>

            {notice && (
              <div
                className={`mb-4 p-3.5 rounded-xl border text-xs flex items-start gap-2 ${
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
                <span>{notice.text}</span>
              </div>
            )}

            <form onSubmit={handleSubmitTicket} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">
                  বিষয়ের ধরন (Category)
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as TicketCategory)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  <option value="alim_guidance">যোগ্য আলেমের পরামর্শ (শরিয়াহ মাসআলা)</option>
                  <option value="payment">পেমেন্ট ও ওয়ালেট রিচার্জ সমস্যা</option>
                  <option value="profile">বায়োডাটা ও প্রোফাইল সমস্যা</option>
                  <option value="account">অ্যাকাউন্ট ও লগইন সহায়তা</option>
                  <option value="complaint">অভিযোগ জমা (Complaint)</option>
                  <option value="general">সাধারণ জিজ্ঞাসা</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">বিষয় *</label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="সংক্ষেপে আপনার বিষয় লিখুন"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#102B59] mb-1">
                  বিস্তারিত বিবরণ *
                </label>
                <textarea
                  rows={5}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="আপনার প্রশ্ন, প্রোফাইল আইডি বা TrxID সহ বিস্তারিত লিখুন..."
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#174DAA] text-white text-xs font-bold hover:bg-[#123B78] disabled:opacity-60"
              >
                <Send className="w-4 h-4" />
                <span>
                  {!user
                    ? 'লগইন করে জমা দিন'
                    : busy
                      ? 'জমা হচ্ছে...'
                      : 'টিকেট জমা দিন'}
                </span>
              </button>
            </form>
          </div>

          {/* Right Sidebar: WhatsApp Direct Support + My Tickets */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-[#102B59] text-white rounded-2xl p-6">
              <h3 className="text-base font-bold">সরাসরি অফিসিয়াল হোয়াটসঅ্যাপ সাপোর্ট</h3>
              <p className="mt-2 text-xs text-slate-300 leading-relaxed">
                তাৎক্ষণিক সহায়তা বা অভিভাবকদের মধ্যস্থতার জন্য আমাদের অফিসিয়াল হোয়াটসঅ্যাপ
                নম্বরে মেসেজ করুন।
              </p>
              <a
                href={wa.url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FFC928] text-[#102B59] text-xs font-bold hover:bg-[#FFD43B]"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp সাপোর্টে যুক্ত হোন</span>
              </a>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-6">
              <div className="flex items-center gap-2 mb-4">
                <HelpCircle className="w-4 h-4 text-[#174DAA]" />
                <h3 className="text-sm font-bold text-[#102B59]">আমার সাপোর্ট টিকেটসমূহ</h3>
              </div>
              {!user ? (
                <p className="text-xs text-slate-500">
                  আপনার পূর্বের টিকেটের অবস্থা দেখতে লগইন করুন।
                </p>
              ) : tickets.length === 0 ? (
                <p className="text-xs text-slate-500">আপনার কোনো সাপোর্ট টিকেট নেই।</p>
              ) : (
                <div className="space-y-3">
                  {tickets.map((t) => (
                    <div
                      key={t.id}
                      className="p-3.5 rounded-xl bg-[#F4F6FA] border border-slate-200/80 text-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#102B59] truncate">{t.subject}</span>
                        <span className="font-mono text-[11px] uppercase font-semibold text-[#174DAA] shrink-0">
                          {t.status}
                        </span>
                      </div>
                      <p className="text-slate-600 line-clamp-2">{t.message}</p>
                      {t.adminReply && (
                        <div className="mt-2 pt-2 border-t border-slate-200 text-emerald-800">
                          <strong>অ্যাডমিন / আলেম উত্তর: </strong>
                          {t.adminReply}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
