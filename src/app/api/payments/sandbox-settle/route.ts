import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext, SETTLEMENT_COOKIE_NAME } from '@/lib/auth';
import { authorizeSandboxGatewaySettlement } from '@/lib/paystack';
import { signPayload } from '@/lib/security';
import { flushToSupabase } from '@/lib/supabase/persistence';

export async function POST(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx.user) {
    return NextResponse.json({ error: 'Unauthenticated' }, { status: 401 });
  }

  const body = (await req.json()) as {
    reference?: string;
    token?: string;
    channel?: string;
  };

  if (!body.reference || !body.token) {
    return NextResponse.json(
      { error: 'Missing transaction reference or gateway token.' },
      { status: 400 }
    );
  }

  const channel = body.channel || 'card';
  const result = authorizeSandboxGatewaySettlement({
    reference: body.reference,
    token: body.token,
    channel,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  await flushToSupabase(['payments', 'rose_bookings']);

  const cookieStore = await cookies();
  cookieStore.set(
    SETTLEMENT_COOKIE_NAME,
    signPayload({
      settledRef: body.reference,
      uid: ctx.user.id,
      amtKobo: result.amountKobo || 300000,
      kind: result.kind || 'membership',
      channel,
      exp: Date.now() + 30 * 60_000,
    }),
    {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 30 * 60,
    }
  );

  if (result.kind === 'booking') {
    return NextResponse.json({
      ok: true,
      redirectUrl: `/bookings/confirmation?reference=${encodeURIComponent(
        body.reference
      )}&code=${encodeURIComponent(result.bookingCode || '')}&token=${encodeURIComponent(
        body.token
      )}`,
    });
  }

  return NextResponse.json({
    ok: true,
    redirectUrl: `/payment/confirmation?reference=${encodeURIComponent(body.reference)}`,
  });
}
