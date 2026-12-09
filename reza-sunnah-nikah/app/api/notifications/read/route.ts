import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
const schema = z.object({ id: z.string().uuid().optional(), all: z.boolean().optional() });
export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'লগইন প্রয়োজন' }, { status: 401 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success || (!parsed.data.id && !parsed.data.all)) return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  let query = supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('user_id', user.id).is('read_at', null);
  if (parsed.data.id) query = query.eq('id', parsed.data.id);
  const { error } = await query;
  if (error) return NextResponse.json({ error: 'আপডেট করা যায়নি' }, { status: 400 });
  return NextResponse.json({ ok: true });
}
