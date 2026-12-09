import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
const schema = z.object({ reason: z.string().max(1000).optional() });
export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'লগইন প্রয়োজন' }, { status: 401 });
  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  const { data, error } = await supabase.rpc('request_account_deletion', { p_reason: parsed.data.reason || null });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true, requestId: data, message: 'আপনার অ্যাকাউন্ট মুছে ফেলার অনুরোধ জমা হয়েছে।' }, { status: 201 });
}
