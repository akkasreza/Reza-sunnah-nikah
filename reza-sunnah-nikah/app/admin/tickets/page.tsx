import SiteShell from '@/components/SiteShell';
import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
export const dynamic = 'force-dynamic';
export default async function AdminTickets() {
  const s = await createClient(); const { data: { user } } = await s.auth.getUser(); if (!user) redirect('/login');
  const { data: allowed } = await s.rpc('has_role', { p_roles: ['super_admin','admin','support_staff'] }); if (!allowed) redirect('/dashboard');
  const { data } = await s.from('support_tickets').select('id,subject,category,message,status,created_at,user_id').order('created_at',{ascending:false}).limit(100);
  return <SiteShell><main className="container section"><h1>সাপোর্ট টিকিট</h1><div className="card" style={{padding:20,overflowX:'auto'}}><table style={{width:'100%',textAlign:'left'}}><thead><tr><th>তারিখ</th><th>বিষয়</th><th>বিভাগ</th><th>বার্তা</th><th>স্ট্যাটাস</th><th>আপডেট</th></tr></thead><tbody>{(data||[]).map(t=><tr key={t.id}><td>{new Date(t.created_at).toLocaleDateString('bn-BD')}</td><td>{t.subject}</td><td>{t.category}</td><td style={{maxWidth:260}}>{t.message}</td><td>{t.status}</td><td><form action="/api/admin/tickets" method="post"><input type="hidden" name="ticketId" value={t.id}/><select name="status" defaultValue={t.status}><option value="open">Open</option><option value="in_progress">In Progress</option><option value="resolved">Resolved</option><option value="closed">Closed</option></select><input name="reply" placeholder="ঐচ্ছিক উত্তর"/><button className="btn primary">আপডেট</button></form></td></tr>)}</tbody></table>{!data?.length&&<p>কোনো টিকিট নেই।</p>}</div></main></SiteShell>;
}
