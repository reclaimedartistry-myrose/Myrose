import 'server-only';
import crypto from 'node:crypto';
import { getDb, getPlatformSettings } from '@/lib/db';
import { generateTransactionReference, signPayload, verifySignedPayload } from '@/lib/security';
import { sendPlatformNotification } from '@/lib/email';
import type { ActiveMembershipInfo } from '@/lib/types';

export function getPaystackSecretKey(): string {
  return (process.env.PAYSTACK_SECRET_KEY || '').trim();
}

export function isLivePaystackConfigured(): boolean {
  const key = getPaystackSecretKey();
  return key.startsWith('sk_test_') || key.startsWith('sk_live_');
}

export interface InitializedCheckout {
  reference: string;
  authorizationUrl: string;
  amountNgn: number;
  amountKobo: number;
  mode: 'paystack_api' | 'paystack_server_sandbox';
}

export async function initializeDailyPassPayment(params: {
  userId: string;
  email: string;
  originUrl: string;
}): Promise<InitializedCheckout> {
  const settings = getPlatformSettings();
  if (!settings.membershipAvailable) {
    throw new Error('Daily membership purchases are temporarily unavailable.');
  }

  const amountNgn = settings.dailyMembershipPriceNgn;
  const amountKobo = amountNgn * 100;
  const reference = generateTransactionReference();
  const db = getDb();
  const nowIso = new Date().toISOString();
  const paymentId = crypto.randomUUID();

  db.prepare(
    `INSERT INTO payments (
       id, user_id, reference, amount_ngn, amount_kobo, currency,
       provider, status, gateway_settled, created_at
     ) VALUES (?, ?, ?, ?, ?, 'NGN', 'paystack', 'pending', 0, ?)`
  ).run(paymentId, params.userId, reference, amountNgn, amountKobo, nowIso);

  const callbackUrl = `${params.originUrl}/payment/confirmation?reference=${encodeURIComponent(reference)}`;

  if (isLivePaystackConfigured()) {
    const secretKey = getPaystackSecretKey();
    const response = await fetch('https://api.paystack.co/transaction/initialize', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: params.email.trim(),
        amount: amountKobo,
        currency: 'NGN',
        reference,
        callback_url: callbackUrl,
        metadata: {
          user_id: params.userId,
          plan: 'daily_membership',
          duration_hours: settings.membershipDurationHours,
        },
      }),
    });

    const payload = (await response.json()) as {
      status?: boolean;
      message?: string;
      data?: { authorization_url?: string };
    };

    if (!response.ok || !payload.status || !payload.data?.authorization_url) {
      db.prepare(`UPDATE payments SET status = 'failed' WHERE id = ?`).run(paymentId);
      throw new Error(payload.message || 'Unable to initialize Paystack payment.');
    }

    return {
      reference,
      authorizationUrl: payload.data.authorization_url,
      amountNgn,
      amountKobo,
      mode: 'paystack_api',
    };
  }

  // Server-signed sandbox checkout gateway when PAYSTACK_SECRET_KEY is not configured yet
  const challengeToken = signPayload({
    ref: reference,
    uid: params.userId,
    amt: amountKobo,
    exp: Date.now() + 30 * 60_000,
  });

  return {
    reference,
    authorizationUrl: `${params.originUrl}/checkout/paystack?reference=${encodeURIComponent(reference)}&token=${encodeURIComponent(challengeToken)}`,
    amountNgn,
    amountKobo,
    mode: 'paystack_server_sandbox',
  };
}

export function authorizeSandboxGatewaySettlement(params: {
  reference: string;
  token: string;
  channel: string;
}): {
  ok: boolean;
  error?: string;
  amountKobo?: number;
  userId?: string;
  kind?: 'membership' | 'booking';
  bookingCode?: string;
} {
  if (isLivePaystackConfigured()) {
    return { ok: false, error: 'Live Paystack mode is enabled; sandbox settlement is disabled.' };
  }

  const verified = verifySignedPayload<{
    ref?: string;
    uid?: string;
    amt?: number;
    kind?: 'membership' | 'booking';
    bookingCode?: string;
  }>(params.token);
  if (!verified || verified.ref !== params.reference || !verified.uid || !verified.amt) {
    return { ok: false, error: 'Invalid or expired payment gateway token.' };
  }

  const db = getDb();
  let payment = db
    .prepare(`SELECT * FROM payments WHERE reference = ? LIMIT 1`)
    .get(params.reference) as Record<string, unknown> | undefined;

  if (!payment) {
    // Hydrate HMAC-verified initialized payment row across serverless instances
    const nowIso = new Date().toISOString();
    db.prepare(
      `INSERT OR IGNORE INTO payments (
         id, user_id, reference, amount_ngn, amount_kobo, currency,
         provider, status, gateway_settled, created_at
       ) VALUES (?, ?, ?, ?, ?, 'NGN', 'paystack', 'pending', 0, ?)`
    ).run(
      crypto.randomUUID(),
      verified.uid,
      params.reference,
      Math.floor(verified.amt / 100),
      verified.amt,
      nowIso
    );
    payment = db
      .prepare(`SELECT * FROM payments WHERE reference = ? LIMIT 1`)
      .get(params.reference) as Record<string, unknown> | undefined;
  }

  if (!payment) {
    return { ok: false, error: 'Transaction reference not found.' };
  }

  if (Number(payment.amount_kobo) !== verified.amt || String(payment.user_id) !== verified.uid) {
    return { ok: false, error: 'Transaction parameters mismatch.' };
  }

  const nowIso = new Date().toISOString();
  db.prepare(
    `UPDATE payments
     SET gateway_settled = 1,
         channel = ?,
         paystack_response_json = ?
     WHERE reference = ?`
  ).run(
    params.channel || 'card',
    JSON.stringify({
      gateway: 'paystack_sandbox_verified',
      kind: verified.kind || 'membership',
      settled_at: nowIso,
      channel: params.channel || 'card',
      currency: 'NGN',
    }),
    params.reference
  );

  // If this is a Rose booking online payment, mark booking paid_online + confirmed if present in this DB
  if (verified.kind === 'booking') {
    db.prepare(
      `UPDATE rose_bookings
       SET payment_status = 'paid_online',
           booking_status = 'confirmed',
           updated_at = ?
       WHERE payment_reference = ?`
    ).run(nowIso, params.reference);
  }

  return {
    ok: true,
    amountKobo: verified.amt,
    userId: verified.uid,
    kind: verified.kind || 'membership',
    bookingCode: verified.bookingCode,
  };
}

/**
 * Verifies a payment reference strictly on the server and atomically activates
 * the 24-hour membership pass. Idempotent: duplicate calls return the existing
 * membership without double-crediting.
 */
export async function verifyAndActivatePayment(reference: string): Promise<{
  verified: boolean;
  alreadyProcessed: boolean;
  membership: ActiveMembershipInfo | null;
  amountNgn: number;
  verifiedAt: string | null;
  message: string;
}> {
  const db = getDb();
  let payment = db
    .prepare(`SELECT * FROM payments WHERE reference = ? LIMIT 1`)
    .get(reference) as Record<string, unknown> | undefined;

  if (!payment && isLivePaystackConfigured()) {
    // Hydrate cross-Lambda payment record from Paystack API (e.g. when webhook lands on a fresh serverless instance)
    const secretKey = getPaystackSecretKey();
    const res = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
      {
        method: 'GET',
        headers: { Authorization: `Bearer ${secretKey}` },
        cache: 'no-store',
      }
    );
    const data = (await res.json()) as {
      status?: boolean;
      data?: {
        amount?: number;
        channel?: string;
        customer?: { email?: string };
        metadata?: { user_id?: string };
      };
    };

    if (res.ok && data.status && data.data) {
      const custEmail = (data.data.customer?.email || '').toLowerCase().trim();
      let resolvedUserId = data.data.metadata?.user_id || '';
      if (resolvedUserId) {
        const exists = db
          .prepare(`SELECT id FROM users WHERE id = ? LIMIT 1`)
          .get(resolvedUserId) as { id: string } | undefined;
        if (!exists && custEmail) {
          const byEmail = db
            .prepare(`SELECT id FROM users WHERE email = ? LIMIT 1`)
            .get(custEmail) as { id: string } | undefined;
          resolvedUserId = byEmail?.id || '';
        }
      } else if (custEmail) {
        const byEmail = db
          .prepare(`SELECT id FROM users WHERE email = ? LIMIT 1`)
          .get(custEmail) as { id: string } | undefined;
        resolvedUserId = byEmail?.id || '';
      }

      if (resolvedUserId) {
        const settings = getPlatformSettings();
        const expectedKobo = settings.dailyMembershipPriceNgn * 100;
        const amtKobo = Math.max(expectedKobo, Number(data.data.amount || expectedKobo));
        const nowIso = new Date().toISOString();
        db.prepare(
          `INSERT OR IGNORE INTO payments (
             id, user_id, reference, amount_ngn, amount_kobo, currency,
             provider, status, channel, gateway_settled, created_at
           ) VALUES (?, ?, ?, ?, ?, 'NGN', 'paystack', 'pending', ?, 0, ?)`
        ).run(
          crypto.randomUUID(),
          resolvedUserId,
          reference,
          Math.floor(amtKobo / 100),
          amtKobo,
          data.data.channel || 'card',
          nowIso
        );
        payment = db
          .prepare(`SELECT * FROM payments WHERE reference = ? LIMIT 1`)
          .get(reference) as Record<string, unknown> | undefined;
      }
    }
  }

  if (!payment) {
    return {
      verified: false,
      alreadyProcessed: false,
      membership: null,
      amountNgn: 0,
      verifiedAt: null,
      message: 'Payment reference was not found.',
    };
  }

  const paymentId = String(payment.id);
  const userId = String(payment.user_id);
  const amountNgn = Number(payment.amount_ngn);
  const expectedKobo = Number(payment.amount_kobo);

  // Idempotency guard: if already verified, return existing linked membership!
  if (String(payment.status) === 'success') {
    const existingMem = db
      .prepare(`SELECT * FROM memberships WHERE payment_id = ? LIMIT 1`)
      .get(paymentId) as Record<string, unknown> | undefined;

    const memInfo: ActiveMembershipInfo | null = existingMem
      ? {
          id: String(existingMem.id),
          userId,
          paymentId,
          startsAt: String(existingMem.starts_at),
          expiresAt: String(existingMem.expires_at),
          durationHours: Number(existingMem.duration_hours),
          remainingSeconds: Math.max(
            0,
            Math.floor((new Date(String(existingMem.expires_at)).getTime() - Date.now()) / 1000)
          ),
          status:
            new Date(String(existingMem.expires_at)).getTime() > Date.now() ? 'active' : 'expired',
        }
      : null;

    return {
      verified: true,
      alreadyProcessed: true,
      membership: memInfo,
      amountNgn,
      verifiedAt: payment.verified_at ? String(payment.verified_at) : null,
      message: 'Payment already verified and membership active.',
    };
  }

  let gatewayChannel = payment.channel ? String(payment.channel) : 'card';
  let gatewayRawJson = payment.paystack_response_json ? String(payment.paystack_response_json) : '';

  if (isLivePaystackConfigured()) {
    const secretKey = getPaystackSecretKey();
    const res = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${secretKey}`,
        },
        cache: 'no-store',
      }
    );
    const data = (await res.json()) as {
      status?: boolean;
      message?: string;
      data?: {
        status?: string;
        amount?: number;
        currency?: string;
        channel?: string;
      };
    };

    if (
      !res.ok ||
      !data.status ||
      data.data?.status !== 'success' ||
      data.data?.currency !== 'NGN' ||
      (data.data?.amount ?? 0) < expectedKobo
    ) {
      return {
        verified: false,
        alreadyProcessed: false,
        membership: null,
        amountNgn,
        verifiedAt: null,
        message: data.message || 'Payment has not been confirmed by Paystack yet.',
      };
    }

    gatewayChannel = data.data.channel || 'card';
    gatewayRawJson = JSON.stringify(data.data);
  } else {
    // In sandbox mode, strictly verify server-side gateway_settled flag!
    if (Number(payment.gateway_settled) !== 1) {
      return {
        verified: false,
        alreadyProcessed: false,
        membership: null,
        amountNgn,
        verifiedAt: null,
        message: 'Payment has not been settled on the server gateway. Frontend-only confirmation is rejected.',
      };
    }
  }

  // Atomic transaction to mark payment succeeded and create exact 24-hour rolling membership
  const settings = getPlatformSettings();
  const durationHours = settings.membershipDurationHours || 24;
  const verifiedDate = new Date();
  const verifiedIso = verifiedDate.toISOString();
  const expiresDate = new Date(verifiedDate.getTime() + durationHours * 3_600_000);
  const expiresIso = expiresDate.toISOString();
  const membershipId = crypto.randomUUID();

  db.exec('BEGIN IMMEDIATE TRANSACTION;');
  try {
    // Re-check status inside transaction to guarantee strict idempotency under concurrency
    const fresh = db
      .prepare(`SELECT status FROM payments WHERE id = ?`)
      .get(paymentId) as { status: string };
    if (fresh.status === 'success') {
      db.exec('COMMIT;');
      return verifyAndActivatePayment(reference);
    }

    db.prepare(
      `UPDATE payments
       SET status = 'success',
           channel = ?,
           paystack_response_json = ?,
           verified_at = ?
       WHERE id = ?`
    ).run(gatewayChannel, gatewayRawJson, verifiedIso, paymentId);

    // Expire any older overlapping pass or keep history clean
    db.prepare(
      `UPDATE memberships SET status = 'expired' WHERE user_id = ? AND status = 'active'`
    ).run(userId);

    db.prepare(
      `INSERT INTO memberships (id, user_id, payment_id, starts_at, expires_at, duration_hours, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'active', ?)`
    ).run(membershipId, userId, paymentId, verifiedIso, expiresIso, durationHours, verifiedIso);

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }

  // Notify customer asynchronously
  const userRow = db
    .prepare(`SELECT email, full_name FROM users WHERE id = ?`)
    .get(userId) as { email: string; full_name: string } | undefined;

  if (userRow) {
    await sendPlatformNotification({
      userId,
      recipientEmail: userRow.email,
      eventType: 'payment_confirmed',
      subject: 'Your My Rose 24-Hour Discovery Pass is Active',
      bodyText: `Hello ${userRow.full_name},\n\nYour payment of ₦${amountNgn.toLocaleString()} (Ref: ${reference}) has been verified.\nYour ${durationHours}-hour Discovery Pass is now active until ${expiresDate.toUTCString()}.`,
      actionUrl: '/discover',
    });
  }

  return {
    verified: true,
    alreadyProcessed: false,
    membership: {
      id: membershipId,
      userId,
      paymentId,
      startsAt: verifiedIso,
      expiresAt: expiresIso,
      durationHours,
      remainingSeconds: durationHours * 3600,
      status: 'active',
    },
    amountNgn,
    verifiedAt: verifiedIso,
    message: 'Payment verified and 24-hour membership activated.',
  };
}

export function verifyPaystackWebhookHmac(rawBody: string, signatureHeader: string | null): boolean {
  const secret = getPaystackSecretKey();
  if (!secret || !signatureHeader) return false;
  const expected = crypto.createHmac('sha512', secret).update(rawBody).digest('hex');
  const bufA = Buffer.from(signatureHeader);
  const bufB = Buffer.from(expected);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function initializeBookingPaystackPayment(params: {
  userId: string;
  email: string;
  bookingId: string;
  bookingCode: string;
  roseNickname: string;
  amountNgn: number;
  companyCommissionNgn: number;
  roseEarningsNgn: number;
  bookingSnapshot: Record<string, unknown>;
  originUrl: string;
}): Promise<InitializedCheckout & { bookingToken: string }> {
  const amountNgn = Math.max(1000, Math.round(params.amountNgn));
  const amountKobo = amountNgn * 100;
  const reference = `MRB-PAY-${Date.now().toString(36).toUpperCase()}-${crypto
    .randomBytes(3)
    .toString('hex')
    .toUpperCase()}`;

  const db = getDb();
  const nowIso = new Date().toISOString();
  const paymentId = crypto.randomUUID();

  db.prepare(
    `INSERT INTO payments (
       id, user_id, reference, amount_ngn, amount_kobo, currency,
       provider, status, gateway_settled, created_at
     ) VALUES (?, ?, ?, ?, ?, 'NGN', 'paystack', 'pending', 0, ?)`
  ).run(paymentId, params.userId, reference, amountNgn, amountKobo, nowIso);

  db.prepare(
    `UPDATE rose_bookings SET payment_reference = ?, updated_at = ? WHERE id = ?`
  ).run(reference, nowIso, params.bookingId);

  const challengeToken = signPayload({
    kind: 'booking',
    ref: reference,
    uid: params.userId,
    amt: amountKobo,
    bookingCode: params.bookingCode,
    snap: params.bookingSnapshot,
    exp: Date.now() + 2 * 3_600_000,
  });

  const callbackUrl = `${params.originUrl}/bookings/confirmation?reference=${encodeURIComponent(
    reference
  )}&code=${encodeURIComponent(params.bookingCode)}&token=${encodeURIComponent(challengeToken)}`;

  if (isLivePaystackConfigured()) {
    const secretKey = getPaystackSecretKey();
    const response = await fetch('https://api.paystack.co/transaction/initialize', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: params.email.trim(),
        amount: amountKobo,
        currency: 'NGN',
        reference,
        callback_url: callbackUrl,
        metadata: {
          kind: 'rose_booking',
          booking_id: params.bookingId,
          booking_code: params.bookingCode,
          rose_nickname: params.roseNickname,
          company_commission_ngn: params.companyCommissionNgn,
          rose_earnings_ngn: params.roseEarningsNgn,
        },
      }),
    });

    const payload = (await response.json()) as {
      status?: boolean;
      message?: string;
      data?: { authorization_url?: string };
    };

    if (!response.ok || !payload.status || !payload.data?.authorization_url) {
      db.prepare(`UPDATE payments SET status = 'failed' WHERE id = ?`).run(paymentId);
      throw new Error(payload.message || 'Unable to initialize Paystack booking payment.');
    }

    return {
      reference,
      authorizationUrl: payload.data.authorization_url,
      amountNgn,
      amountKobo,
      mode: 'paystack_api',
      bookingToken: challengeToken,
    };
  }

  return {
    reference,
    authorizationUrl: `${params.originUrl}/checkout/paystack?kind=booking&amount=${amountNgn}&rose=${encodeURIComponent(
      params.roseNickname
    )}&reference=${encodeURIComponent(reference)}&token=${encodeURIComponent(challengeToken)}`,
    amountNgn,
    amountKobo,
    mode: 'paystack_server_sandbox',
    bookingToken: challengeToken,
  };
}

