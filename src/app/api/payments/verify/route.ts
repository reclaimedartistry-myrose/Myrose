import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import {
  clearCapturePenaltyCookie,
  getAuthContext,
  issueMembershipPassCookie,
  SETTLEMENT_COOKIE_NAME,
} from '@/lib/auth';
import { getDb, getPlatformSettings } from '@/lib/db';
import {
  getPaystackSecretKey,
  isLivePaystackConfigured,
  verifyAndActivatePayment,
} from '@/lib/paystack';
import { verifySignedPayload } from '@/lib/security';
import { flushToSupabase } from '@/lib/supabase/persistence';

export async function GET(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx.user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const reference = req.nextUrl.searchParams.get('reference')?.trim();
  if (!reference) {
    return NextResponse.json({ error: 'Transaction reference is required.' }, { status: 400 });
  }

  const db = getDb();
  let ownerRow = db
    .prepare(`SELECT user_id, gateway_settled FROM payments WHERE reference = ? LIMIT 1`)
    .get(reference) as { user_id: string; gateway_settled: number } | undefined;

  // Live Paystack Cross-Lambda Hydration: if initialize ran on another serverless instance,
  // verify ownership against Paystack's authoritative API and hydrate the payment record locally.
  if (!ownerRow && isLivePaystackConfigured()) {
    const secretKey = getPaystackSecretKey();
    const paystackRes = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
      {
        headers: { Authorization: `Bearer ${secretKey}` },
        cache: 'no-store',
      }
    );
    const paystackPayload = (await paystackRes.json()) as {
      status?: boolean;
      data?: {
        amount?: number;
        currency?: string;
        channel?: string;
        customer?: { email?: string };
        metadata?: { user_id?: string };
      };
    };

    const metaUid = paystackPayload.data?.metadata?.user_id;
    const custEmail = paystackPayload.data?.customer?.email?.toLowerCase().trim();
    const belongsToViewer =
      ctx.isAdmin ||
      (metaUid && metaUid === ctx.user.id) ||
      (custEmail && custEmail === ctx.user.email.toLowerCase().trim());

    if (paystackRes.ok && paystackPayload.status && belongsToViewer) {
      const settings = getPlatformSettings();
      const expectedKobo = settings.dailyMembershipPriceNgn * 100;
      const amtKobo = Math.max(expectedKobo, Number(paystackPayload.data?.amount || expectedKobo));
      const nowIso = new Date().toISOString();

      db.prepare(
        `INSERT OR IGNORE INTO payments (
           id, user_id, reference, amount_ngn, amount_kobo, currency,
           provider, status, channel, gateway_settled, created_at
         ) VALUES (?, ?, ?, ?, ?, 'NGN', 'paystack', 'pending', ?, 0, ?)`
      ).run(
        crypto.randomUUID(),
        ctx.user.id,
        reference,
        Math.floor(amtKobo / 100),
        amtKobo,
        paystackPayload.data?.channel || 'card',
        nowIso
      );

      ownerRow = db
        .prepare(`SELECT user_id, gateway_settled FROM payments WHERE reference = ? LIMIT 1`)
        .get(reference) as { user_id: string; gateway_settled: number } | undefined;
    }
  }

  // Hydrate server-signed sandbox settlement receipt across serverless instances when in sandbox mode
  if ((!ownerRow || Number(ownerRow.gateway_settled) !== 1) && !isLivePaystackConfigured()) {
    const cookieStore = await cookies();
    const settlementCookie = cookieStore.get(SETTLEMENT_COOKIE_NAME)?.value;
    if (settlementCookie) {
      const parsed = verifySignedPayload<{
        settledRef?: string;
        uid?: string;
        amtKobo?: number;
        channel?: string;
      }>(settlementCookie);

      if (parsed?.settledRef === reference && parsed.uid === ctx.user.id && parsed.amtKobo) {
        const nowIso = new Date().toISOString();
        if (!ownerRow) {
          db.prepare(
            `INSERT OR IGNORE INTO payments (
               id, user_id, reference, amount_ngn, amount_kobo, currency,
               provider, status, channel, gateway_settled, paystack_response_json, created_at
             ) VALUES (?, ?, ?, ?, ?, 'NGN', 'paystack', 'pending', ?, 1, ?, ?)`
          ).run(
            crypto.randomUUID(),
            parsed.uid,
            reference,
            Math.floor(parsed.amtKobo / 100),
            parsed.amtKobo,
            parsed.channel || 'card',
            JSON.stringify({
              gateway: 'paystack_sandbox_verified',
              settled_at: nowIso,
              channel: parsed.channel || 'card',
              currency: 'NGN',
            }),
            nowIso
          );
        } else {
          db.prepare(
            `UPDATE payments SET gateway_settled = 1, channel = ? WHERE reference = ?`
          ).run(parsed.channel || 'card', reference);
        }
        ownerRow = db
          .prepare(`SELECT user_id, gateway_settled FROM payments WHERE reference = ? LIMIT 1`)
          .get(reference) as { user_id: string; gateway_settled: number } | undefined;
      }
    }
  }

  if (!ownerRow || (ownerRow.user_id !== ctx.user.id && !ctx.isAdmin)) {
    return NextResponse.json({ error: 'Transaction not found.' }, { status: 404 });
  }

  const verification = await verifyAndActivatePayment(reference);
  if (verification.verified && verification.membership) {
    await flushToSupabase(['payments', 'memberships', 'notifications']);
    if (!verification.alreadyProcessed) {
      await clearCapturePenaltyCookie();
    }
    await issueMembershipPassCookie(verification.membership);
  }

  return NextResponse.json(verification, { status: verification.verified ? 200 : 400 });
}
