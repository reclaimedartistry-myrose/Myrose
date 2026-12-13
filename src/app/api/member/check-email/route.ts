import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { AWAITING_SIGN_IN_PASSWORD_SENTINEL, getDb } from '@/lib/db';
import { checkRateLimit, generateOtpCode, generateSecureToken } from '@/lib/security';
import { sendPlatformNotification } from '@/lib/email';
import {
  ensureSupabaseHydrated,
  flushToSupabase,
} from '@/lib/supabase/persistence';

export async function POST(req: NextRequest) {
  await ensureSupabaseHydrated();
  const ip = req.headers.get('x-forwarded-for') || 'local';
  const rl = checkRateLimit(`member-check:${ip}`, 12, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many requests. Please wait ${rl.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  const body = (await req.json()) as { email?: string };
  const email = (body.email || '').toLowerCase().trim();
  if (!email || !email.includes('@')) {
    return NextResponse.json(
      { error: 'Please enter a valid email address.' },
      { status: 400 }
    );
  }

  const db = getDb();
  const approvedRow = db
    .prepare(`SELECT * FROM approved_emails WHERE lower(trim(email)) = ? LIMIT 1`)
    .get(email) as Record<string, unknown> | undefined;

  if (!approvedRow || String(approvedRow.status) === 'revoked') {
    return NextResponse.json(
      {
        authorised: false,
        error:
          'Your email address has not been authorised to register on My Rose. Please contact the administrator.',
      },
      { status: 403 }
    );
  }

  const existingUser = db
    .prepare(`SELECT id, password_hash FROM users WHERE lower(trim(email)) = ? LIMIT 1`)
    .get(email) as { id: string; password_hash: string } | undefined;

  const isAlreadyClaimed =
    String(approvedRow.status) === 'registered' ||
    (Boolean(existingUser) &&
      String(existingUser?.password_hash) !== AWAITING_SIGN_IN_PASSWORD_SENTINEL);

  if (isAlreadyClaimed) {
    return NextResponse.json(
      {
        authorised: false,
        alreadyRegistered: true,
        error:
          'This authorised email address has already been used to create a member account and cannot be reused. Please sign in instead.',
      },
      { status: 409 }
    );
  }

  const otpCode = generateOtpCode();
  const magicToken = generateSecureToken(24);
  const nowIso = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 30 * 60_000).toISOString();

  db.prepare(
    `INSERT INTO verification_codes (id, email, purpose, code, magic_token, expires_at, created_at)
     VALUES (?, ?, 'member_register', ?, ?, ?, ?)`
  ).run(crypto.randomUUID(), email, otpCode, magicToken, expiresAt, nowIso);

  const authUrl = `${req.nextUrl.origin}/member/register?email=${encodeURIComponent(email)}&token=${encodeURIComponent(magicToken)}`;

  await sendPlatformNotification({
    recipientEmail: email,
    eventType: 'email_verification',
    subject: 'My Rose Member Registration Verification Code',
    bodyText: `Your email has been verified against the My Rose pre-approved member list.\n\nYour 6-digit verification code is: ${otpCode}\n\nEnter this code or click the link below to complete account creation and access your member profile application.`,
    actionUrl: authUrl,
    otpPreview: otpCode,
  });

  await flushToSupabase(['verification_codes', 'notifications']);

  return NextResponse.json({
    authorised: true,
    email,
    message: 'Verification code sent to your pre-approved email address.',
  });
}
