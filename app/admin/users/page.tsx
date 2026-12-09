import SiteShell from '@/components/SiteShell';
import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';import AdminRoleManager from '@/components/AdminRoleManager';
export const dynamic = 'force-dynamic';
export default async function AdminUsers() {
  const s=await createClient(); const {data:{user}}=await s.auth.getUser(); if(!user) redirect('/login');
  const {data:allowed}=await s.rpc('has_role',{p_roles:['super_admin','admin']}); if(!allowed) redirect('/dashboard');
  const {data:superAdmin}=await s.rpc('has_role',{p_roles:['super_admin']});const {data:users}=await s.from('users').select('id,full_name,phone,gender,created_at,user_roles(role)').order('created_at',{ascending:false}).limit(100);
  return <SiteShell><main className="container section"><h1>ব্যবহারকারী ও স্টাফ তালিকা</h1>{superAdmin&&<AdminRoleManager/>}<p className="muted">Role পরিবর্তন কেবল Super Admin করতে পারবেন; প্রতিটি পরিবর্তন Audit Log-এ সংরক্ষিত হয়।</p><div className="card" style={{padding:20,overflowX:'auto'}}><table style={{width:'100%',textAlign:'left'}}><thead><tr><th>নাম</th><th>ফোন</th><th>লিঙ্গ</th><th>Role</th><th>যোগদান</th></tr></thead><tbody>{(users||[]).map((u:any)=><tr key={u.id}><td>{u.full_name}</td><td>{u.phone||'—'}</td><td>{u.gender||'—'}</td><td>{(u.user_roles||[]).map((r:any)=>r.role).join(', ')||'user'}</td><td>{new Date(u.created_at).toLocaleDateString('bn-BD')}</td></tr>)}</tbody></table></div></main></SiteShell>;
}
