import {NextResponse} from 'next/server';
import {createClient} from '@/lib/supabase/server';
export const dynamic='force-dynamic';
export const runtime='nodejs';
export async function GET(){
 const missing=['NEXT_PUBLIC_SUPABASE_URL','NEXT_PUBLIC_SUPABASE_ANON_KEY','NEXT_PUBLIC_SITE_URL'].filter(k=>!process.env[k]);
 if(missing.length)return NextResponse.json({status:'not_ready',checks:{environment:false,database:false},missing},{status:503});
 try{
  const supabase=await createClient();
  const {error}=await supabase.from('recharge_packages').select('id',{head:true,count:'exact'});
  if(error)throw error;
  return NextResponse.json({status:'ok',checks:{environment:true,database:true},timestamp:new Date().toISOString()},{headers:{'Cache-Control':'no-store'}});
 }catch{
  return NextResponse.json({status:'degraded',checks:{environment:true,database:false},message:'Database connection or required migrations are unavailable.'},{status:503,headers:{'Cache-Control':'no-store'}});
 }
}
