import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
const schema = z.object({ ticketId: z.string().uuid(), status: z.enum(['open','in_progress','resolved','closed']), reply: z.string().max(1200).optional() });
export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  let body: unknown;
  if (req.headers.get('content-type')?.includes('application/json')) body = await req.json().catch(() => null);
  else { const form = await req.formData(); body = { ticketId: form.get('ticketId'), status: form.get('status'), reply: form.get('reply') || undefined }; }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  const { error } = await supabase.rpc('update_support_ticket', { p_ticket_id: parsed.data.ticketId, p_status: parsed.data.status, p_reply: parsed.data.reply || null });
  if (error) return NextResponse.json({ error: error.message }, { status: 403 });
  if (req.headers.get('content-type')?.includes('application/json')) return NextResponse.json({ ok: true });
  return NextResponse.redirect(new URL('/admin/tickets', req.url), 303);
}
