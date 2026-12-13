import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import {
  ensureAuthorisedMemberAccount,
  getDb,
  isConfiguredAdminEmail,
  isEmailAuthorisedForMember,
} from '@/lib/db';
import {
  createSessionCookie,
  getAuthContext,
  MEMBER_INVITE_COOKIE_NAME,
  OTP_COOKIE_NAME,
} from '@/lib/auth';
import {
  checkRateLimit,
  generateOtpCode,
  generateSecureToken,
  signPayload,
  verifySignedPayload,
} from '@/lib/security';
import { sendPlatformNotification } from '@/lib/email';
import { flushToSupabase } from '@/lib/supabase/persistence';

interface SignedOtpChallenge {
  email: string;
  purpose: string;
  code: string;
  magicToken: string;
}

export async function GET(req: NextRequest) {
  const ctx = await getAuthContext();
  const emailParam = req.nextUrl.searchParams.get('email')?.toLowerCase().trim();
  const targetEmail = ctx.user?.email || emailParam;

  if (!targetEmail) {
    return NextResponse.json({ authenticated: false });
  }

  return NextResponse.json({
    authenticated: Boolean(ctx.user),
    email: targetEmail,
    emailVerified: ctx.user?.emailVerified ?? false,
  });
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for') || 'local';
  const rl = checkRateLimit(`verify:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many requests. Try again in ${rl.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  const body = (await req.json()) as {
    action?: 'verify' | 'resend';
    email?: string;
    code?: string;
    token?: string;
  };

  const ctx = await getAuthContext();
  const db = getDb();
  const nowIso = new Date().toISOString();
  const cookieStore = await cookies();

  if (body.action === 'resend') {
    const email = (ctx.user?.email || body.email || '').toLowerCase().trim();
    if (!email) {
      return NextResponse.json({ error: 'Email address is required.' }, { status: 400 });
    }
    const userRow = db.prepare(`SELECT id, full_name FROM users WHERE email = ?`).get(email) as
      | { id: string; full_name: string }
      | undefined;
    if (!userRow) {
      return NextResponse.json({ ok: true });
    }

    const otpCode = generateOtpCode();
    const magicToken = generateSecureToken(24);
    const expiresAt = new Date(Date.now() + 30 * 60_000).toISOString();

    db.prepare(
      `INSERT INTO verification_codes (id, email, purpose, code, magic_token, expires_at, created_at)
       VALUES (?, ?, 'customer_verify', ?, ?, ?, ?)`
    ).run(crypto.randomUUID(), email, otpCode, magicToken, expiresAt, nowIso);

    cookieStore.set(
      OTP_COOKIE_NAME,
      signPayload({
        email,
        purpose: 'customer_verify',
        code: otpCode,
        magicToken,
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

    const verifyUrl = `${req.nextUrl.origin}/verify-email?token=${encodeURIComponent(magicToken)}&email=${encodeURIComponent(email)}`;
    await sendPlatformNotification({
      userId: userRow.id,
      recipientEmail: email,
      eventType: 'email_verification',
      subject: 'Your new My Rose verification code',
      bodyText: `Hello ${userRow.full_name},\n\nYour new 6-digit verification code is: ${otpCode}`,
      actionUrl: verifyUrl,
      otpPreview: otpCode,
    });

    await flushToSupabase(['verification_codes', 'notifications']);

    return NextResponse.json({
      ok: true,
    });
  }

  // Verify via magic token or 6-digit code
  let verifiedEmail: string | null = null;
  let record: Record<string, unknown> | undefined;

  if (body.token) {
    record = db
      .prepare(
        `SELECT * FROM verification_codes
         WHERE magic_token = ? AND purpose = 'customer_verify' AND used_at IS NULL AND expires_at > ?
         LIMIT 1`
      )
      .get(body.token.trim(), nowIso) as Record<string, unknown> | undefined;
  } else if (body.code) {
    const email = (ctx.user?.email || body.email || '').toLowerCase().trim();
    record = db
      .prepare(
        `SELECT * FROM verification_codes
         WHERE email = ? AND code = ? AND purpose = 'customer_verify' AND used_at IS NULL AND expires_at > ?
         ORDER BY created_at DESC LIMIT 1`
      )
      .get(email, body.code.trim(), nowIso) as Record<string, unknown> | undefined;
  }

  if (record) {
    verifiedEmail = String(record.email).toLowerCase();
    db.prepare(`UPDATE verification_codes SET used_at = ? WHERE id = ?`).run(
      nowIso,
      String(record.id)
    );
  } else {
    // Check HMAC-signed OTP challenge cookie across serverless instances
    const otpCookie = cookieStore.get(OTP_COOKIE_NAME)?.value;
    if (otpCookie) {
      const parsed = verifySignedPayload<SignedOtpChallenge>(otpCookie);
      const candidateEmail = (ctx.user?.email || body.email || '').toLowerCase().trim();
      if (
        parsed &&
        parsed.purpose === 'customer_verify' &&
        ((body.code && parsed.code === body.code.trim() && parsed.email === candidateEmail) ||
          (body.token && parsed.magicToken === body.token.trim()))
      ) {
        verifiedEmail = parsed.email;
      }
    }
  }

  if (!verifiedEmail) {
    return NextResponse.json(
      { error: 'Invalid or expired verification code. Please request a fresh code.' },
      { status: 400 }
    );
  }

  cookieStore.delete(OTP_COOKIE_NAME);

  db.prepare(`UPDATE users SET email_verified = 1, updated_at = ? WHERE lower(trim(email)) = ?`).run(
    nowIso,
    verifiedEmail
  );

  const rawInvite = cookieStore.get(MEMBER_INVITE_COOKIE_NAME)?.value;
  const verifiedInvite = rawInvite
    ? verifySignedPayload<{ email?: string; purpose?: string }>(rawInvite)
    : null;
  const hasValidInvite = Boolean(
    verifiedInvite &&
      verifiedInvite.purpose === 'member_invite' &&
      verifiedInvite.email?.toLowerCase().trim() === verifiedEmail
  );

  let userRow = db
    .prepare(`SELECT id, role, full_name FROM users WHERE lower(trim(email)) = ? LIMIT 1`)
    .get(verifiedEmail) as { id: string; role: string; full_name?: string } | undefined;

  if (
    !isConfiguredAdminEmail(verifiedEmail) &&
    (hasValidInvite || userRow?.role === 'member' || isEmailAuthorisedForMember(verifiedEmail, db))
  ) {
    const provisioned = ensureAuthorisedMemberAccount({
      email: verifiedEmail,
      fullName: userRow?.full_name || null,
      existingUserId: userRow?.id || null,
      forceAuthorise: hasValidInvite || userRow?.role === 'member',
    });
    cookieStore.delete(MEMBER_INVITE_COOKIE_NAME);
    await flushToSupabase([
      'users',
      'verification_codes',
      'approved_emails',
      'member_profiles',
      'private_member_details',
      'profile_applications',
    ]);
    await createSessionCookie(provisioned.userId);
    return NextResponse.json({
      ok: true,
      role: 'member',
      redirectTo: '/member/dashboard',
    });
  }

  await flushToSupabase(['users', 'verification_codes']);

  if (userRow) {
    await createSessionCookie(userRow.id);
    return NextResponse.json({
      ok: true,
      role: userRow.role,
      redirectTo: userRow.role === 'member' ? '/member/dashboard' : '/',
    });
  }

  return NextResponse.json({ ok: true, redirectTo: '/login' });
}
