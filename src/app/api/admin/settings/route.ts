import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/auth';
import { getDb, getPlatformSettings, updatePlatformSettings } from '@/lib/db';
import { isLivePaystackConfigured } from '@/lib/paystack';
import { flushToSupabase } from '@/lib/supabase/persistence';

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx.user || !ctx.isAdmin) {
    return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 });
  }

  const db = getDb();
  const settings = getPlatformSettings();

  const payments = db
    .prepare(
      `SELECT p.*, u.email AS user_email, u.full_name AS user_name
       FROM payments p
       JOIN users u ON u.id = p.user_id
       ORDER BY p.created_at DESC
       LIMIT 100`
    )
    .all();

  const nowIso = new Date().toISOString();
  db.prepare(
    `UPDATE memberships SET status = 'expired' WHERE status = 'active' AND expires_at <= ?`
  ).run(nowIso);

  const memberships = db
    .prepare(
      `SELECT m.*, u.email AS user_email, u.full_name AS user_name
       FROM memberships m
       JOIN users u ON u.id = m.user_id
       ORDER BY m.created_at DESC
       LIMIT 100`
    )
    .all();

  const pubKey = process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY || '';

  return NextResponse.json({
    settings,
    payments,
    memberships,
    paystackStatus: {
      mode: isLivePaystackConfigured() ? 'live' : 'sandbox',
      publicKeyConfigured: Boolean(pubKey.startsWith('pk_')),
      publicKeyMasked: pubKey ? `${pubKey.slice(0, 12)}••••••••${pubKey.slice(-4)}` : null,
      webhookUrl: `${
        process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, '') || 'https://myrose-livid.vercel.app'
      }/api/webhooks/paystack`,
    },
  });
}

export async function PATCH(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx.user || !ctx.isAdmin) {
    return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 });
  }

  const body = (await req.json()) as {
    dailyMembershipPriceNgn?: number;
    membershipDurationHours?: number;
    paymentDescription?: string;
    promotionalText?: string;
    membershipAvailable?: boolean;
    adminEmail?: string;
  };

  if (
    body.dailyMembershipPriceNgn !== undefined &&
    (Number.isNaN(Number(body.dailyMembershipPriceNgn)) || Number(body.dailyMembershipPriceNgn) < 100)
  ) {
    return NextResponse.json(
      { error: 'Daily membership price must be at least ₦100.' },
      { status: 400 }
    );
  }

  const updated = updatePlatformSettings(body, ctx.user.id);
  await flushToSupabase(['platform_settings', 'audit_logs']);
  return NextResponse.json({ ok: true, settings: updated });
}
