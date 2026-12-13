import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/auth';
import { initializeDailyPassPayment } from '@/lib/paystack';
import { checkRateLimit } from '@/lib/security';
import { flushToSupabase } from '@/lib/supabase/persistence';

export async function POST(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx.user) {
    return NextResponse.json(
      { error: 'Please sign in or create a customer account to purchase access.' },
      { status: 401 }
    );
  }

  if (ctx.user.role !== 'customer') {
    return NextResponse.json(
      { error: 'Daily discovery passes are only for customer accounts.' },
      { status: 403 }
    );
  }

  if (!ctx.user.emailVerified) {
    return NextResponse.json(
      { error: 'Please verify your email address before purchasing a daily pass.' },
      { status: 403 }
    );
  }

  if (!ctx.user.ageVerified) {
    return NextResponse.json(
      { error: 'Please complete 18+ age verification in your account before continuing.' },
      { status: 403 }
    );
  }

  const rl = checkRateLimit(`pay-init:${ctx.user.id}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Please wait ${rl.retryAfterSeconds}s before initiating another payment.` },
      { status: 429 }
    );
  }

  try {
    const originUrl =
      process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, '') || req.nextUrl.origin;
    const checkout = await initializeDailyPassPayment({
      userId: ctx.user.id,
      email: ctx.user.email,
      originUrl,
    });
    await flushToSupabase(['payments']);
    return NextResponse.json({ ok: true, ...checkout });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to initialize payment.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
