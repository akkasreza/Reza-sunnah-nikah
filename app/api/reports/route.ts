import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
const schema = z.object({ profileId: z.string().uuid(), reason: z.string().min(8).max(1000) });
export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'লগইন প্রয়োজন' }, { status: 401 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'রিপোর্টের কারণ লিখুন' }, { status: 400 });
  const { data, error } = await supabase.rpc('report_profile', { p_profile_id: parsed.data.profileId, p_reason: parsed.data.reason });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true, reportId: data }, { status: 201 });
}
