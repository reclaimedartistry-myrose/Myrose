import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  AWAITING_SIGN_IN_PASSWORD_SENTINEL,
  ensureAuthorisedMemberAccount,
  getDb,
  isConfiguredAdminEmail,
  isEmailAuthorisedForMember,
  isEmailRevokedForMember,
} from '@/lib/db';
import {
  createSessionCookie,
  MEMBER_INVITE_COOKIE_NAME,
  OTP_COOKIE_NAME,
} from '@/lib/auth';
import { attachSessionAndPassCookies } from '@/lib/google-auth-utils';
import {
  calculateAgeFromDob,
  checkRateLimit,
  generateOtpCode,
  generateSecureToken,
  hashPassword,
  sanitizeText,
  signPayload,
  verifyPassword,
  verifySignedPayload,
} from '@/lib/security';
import { sendPlatformNotification } from '@/lib/email';
import {
  ensureSupabaseHydrated,
  flushToSupabase,
} from '@/lib/supabase/persistence';

const registerSchema = z.object({
  fullName: z.string().min(2, 'Please enter your full name.').max(120),
  email: z.string().email('Please enter a valid email address.'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters long.')
    .max(128),
  dateOfBirth: z.string().min(8, 'Date of birth is required.'),
  gender: z.string().min(1, 'Please select your gender.').max(40),
  preferredLocation: z.string().min(2).max(120).default('Uyo, Akwa Ibom'),
  confirmAdult: z.boolean().refine((v) => v === true, {
    message: 'You must confirm that you are at least 18 years old.',
  }),
  inviteToken: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for') || 'local';
  const rl = checkRateLimit(`register:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many registration attempts. Try again in ${rl.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  try {
    await ensureSupabaseHydrated();
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      const firstErr = parsed.error.issues[0]?.message || 'Invalid registration details.';
      return NextResponse.json({ error: firstErr }, { status: 400 });
    }

    const { fullName, email, password, dateOfBirth, gender, preferredLocation } = parsed.data;
    const normalizedEmail = email.toLowerCase().trim();

    const age = calculateAgeFromDob(dateOfBirth);
    if (age < 18 || age > 110) {
      return NextResponse.json(
        { error: 'My Rose is strictly an adult (18+) platform. You must be at least 18 years old.' },
        { status: 400 }
      );
    }

    const db = getDb();
    const rawInvite =
      parsed.data.inviteToken?.trim() ||
      req.cookies.get(MEMBER_INVITE_COOKIE_NAME)?.value ||
      null;
    const verifiedInvite = rawInvite
      ? verifySignedPayload<{ email?: string; purpose?: string }>(rawInvite)
      : null;
    const hasValidInvite = Boolean(
      verifiedInvite &&
        verifiedInvite.purpose === 'member_invite' &&
        verifiedInvite.email?.toLowerCase().trim() === normalizedEmail
    );

    const isRevoked =
      !isConfiguredAdminEmail(normalizedEmail) &&
      isEmailRevokedForMember(normalizedEmail, db);

    if (isRevoked && hasValidInvite) {
      return NextResponse.json(
        { error: 'Your Rose Member authorisation has been revoked by the Administrator.' },
        { status: 403 }
      );
    }

    const isAuthorisedMember =
      !isConfiguredAdminEmail(normalizedEmail) &&
      !isRevoked &&
      (hasValidInvite || isEmailAuthorisedForMember(normalizedEmail, db));

    const existing = db
      .prepare(`SELECT id, role, password_hash FROM users WHERE lower(trim(email)) = ? LIMIT 1`)
      .get(normalizedEmail) as
      | { id: string; role: string; password_hash: string }
      | undefined;

    if (isAuthorisedMember) {
      const isAwaitingFirstSignIn =
        Boolean(existing) &&
        String(existing?.password_hash) === AWAITING_SIGN_IN_PASSWORD_SENTINEL;

      if (
        existing &&
        !isAwaitingFirstSignIn &&
        !verifyPassword(password, String(existing.password_hash))
      ) {
        return NextResponse.json(
          {
            error:
              'Your Rose Member email is already registered. Please tap Sign In or Continue with Google to open your profile.',
          },
          { status: 409 }
        );
      }

      const passwordHash =
        !existing || isAwaitingFirstSignIn ? hashPassword(password) : undefined;
      const provisioned = ensureAuthorisedMemberAccount({
        email: normalizedEmail,
        fullName: sanitizeText(fullName, 120),
        passwordHash,
        existingUserId: existing?.id || null,
        forceAuthorise: true,
      });

      await flushToSupabase([
        'users',
        'approved_emails',
        'member_profiles',
        'private_member_details',
        'profile_applications',
      ]);

      const res = NextResponse.json({
        ok: true,
        userId: provisioned.userId,
        email: normalizedEmail,
        role: 'member',
        requiresEmailVerification: false,
        redirectTo: '/member/dashboard',
      });
      await attachSessionAndPassCookies(res, provisioned.userId, 'member');
      return res;
    }

    if (existing) {
      return NextResponse.json(
        { error: 'An account with this email address already exists. Please sign in.' },
        { status: 409 }
      );
    }

    const userId = crypto.randomUUID();
    const nowIso = new Date().toISOString();
    const passwordHash = hashPassword(password);

    db.prepare(
      `INSERT INTO users (
         id, email, password_hash, full_name, role, gender, date_of_birth,
         preferred_location, email_verified, age_verified, age_verified_at,
         is_active, created_at, updated_at
       ) VALUES (?, ?, ?, ?, 'customer', ?, ?, ?, 0, 1, ?, 1, ?, ?)`
    ).run(
      userId,
      normalizedEmail,
      passwordHash,
      sanitizeText(fullName, 120),
      sanitizeText(gender, 40),
      dateOfBirth,
      sanitizeText(preferredLocation, 120),
      nowIso,
      nowIso,
      nowIso
    );

    const otpCode = generateOtpCode();
    const magicToken = generateSecureToken(24);
    const expiresAt = new Date(Date.now() + 30 * 60_000).toISOString();

    db.prepare(
      `INSERT INTO verification_codes (id, email, purpose, code, magic_token, expires_at, created_at)
       VALUES (?, ?, 'customer_verify', ?, ?, ?, ?)`
    ).run(crypto.randomUUID(), normalizedEmail, otpCode, magicToken, expiresAt, nowIso);

    const origin = req.nextUrl.origin;
    const verifyUrl = `${origin}/verify-email?token=${encodeURIComponent(magicToken)}&email=${encodeURIComponent(normalizedEmail)}`;

    await sendPlatformNotification({
      userId,
      recipientEmail: normalizedEmail,
      eventType: 'email_verification',
      subject: 'Verify your My Rose email address',
      bodyText: `Welcome to My Rose, ${sanitizeText(fullName, 80)}.\n\nYour 6-digit email verification code is: ${otpCode}\n\nAlternatively, click the verification button below to verify your email and continue.`,
      actionUrl: verifyUrl,
      otpPreview: otpCode,
    });

    await createSessionCookie(userId);

    const cookieStore = await cookies();
    cookieStore.set(
      OTP_COOKIE_NAME,
      signPayload({
        email: normalizedEmail,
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

    await flushToSupabase(['users', 'verification_codes', 'notifications']);

    return NextResponse.json({
      ok: true,
      userId,
      email: normalizedEmail,
      requiresEmailVerification: true,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Registration failed.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
