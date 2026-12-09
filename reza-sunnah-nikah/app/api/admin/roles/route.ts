import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
const schema=z.object({userId:z.string().uuid(),role:z.enum(['admin','moderator','finance_manager','support_staff']),grant:z.enum(['true','false'])});
export async function POST(req:Request){const s=await createClient();const {data:{user}}=await s.auth.getUser();if(!user)return NextResponse.json({error:'Unauthorized'},{status:401});const parsed=schema.safeParse(await req.json().catch(()=>null));if(!parsed.success)return NextResponse.json({error:'Invalid request'},{status:400});const {data:ok}=await s.rpc('has_role',{p_roles:['super_admin']});if(!ok)return NextResponse.json({error:'Forbidden'},{status:403});const {error}=await s.rpc('assign_user_role',{p_target_user:parsed.data.userId,p_role:parsed.data.role,p_grant:parsed.data.grant==='true'});if(error)return NextResponse.json({error:error.message},{status:400});return NextResponse.json({ok:true});}
