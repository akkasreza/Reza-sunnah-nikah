import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { rechargeSchema } from '@/lib/validation';

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'লগইন প্রয়োজন' }, { status: 401 });
  const parsed = rechargeSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'সঠিক তথ্য দিন', details: parsed.error.flatten() }, { status: 400 });
  const { packageId, method, senderNumber, transactionId } = parsed.data;
  const { data, error } = await supabase.rpc('create_recharge_request', {
    p_package_id: packageId, p_method: method, p_sender_number: senderNumber, p_transaction_id: transactionId,
  });
  if (error) return NextResponse.json({ error: error.message.includes('Transaction ID') ? 'এই Transaction ID আগে জমা দেওয়া হয়েছে।' : error.message }, { status: 400 });
  return NextResponse.json({ paymentId: data, status: 'pending', message: 'পেমেন্ট রিকোয়েস্ট জমা হয়েছে। যাচাই না হওয়া পর্যন্ত ক্রেডিট যোগ হবে না।' }, { status: 201 });
}
