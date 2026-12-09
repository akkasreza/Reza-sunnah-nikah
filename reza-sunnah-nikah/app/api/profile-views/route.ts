import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
const schema = z.object({ profileId: z.string().uuid() });
export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  const supabase = await createClient();
  const { error } = await supabase.rpc('record_profile_view', { p_profile_id: parsed.data.profileId });
  if (error) return NextResponse.json({ error: 'Could not record view' }, { status: 400 });
  return NextResponse.json({ ok: true });
}
