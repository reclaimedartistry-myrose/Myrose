import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  AWAITING_SIGN_IN_PASSWORD_SENTINEL,
  ensureAuthorisedMemberAccount,
  getDb,
  getPlatformSettings,
} from '@/lib/db';
import { createSessionCookie } from '@/lib/auth';
import { checkRateLimit, hashPassword, sanitizeText } from '@/lib/security';
import { sendPlatformNotification } from '@/lib/email';
import {
  ensureSupabaseHydrated,
  flushToSupabase,
} from '@/lib/supabase/persistence';

export async function POST(req: NextRequest) {
  await ensureSupabaseHydrated();
  const ip = req.headers.get('x-forwarded-for') || 'local';
  const rl = checkRateLimit(`member-reg:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many requests. Please wait ${rl.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  const body = (await req.json()) as {
    email?: string;
    code?: string;
    token?: string;
    fullName?: string;
    password?: string;
  };

  const email = (body.email || '').toLowerCase().trim();
  const fullName = sanitizeText(body.fullName, 120);
  const password = body.password || '';

  if (!email || !fullName || password.length < 8) {
    return NextResponse.json(
      { error: 'Full name, pre-approved email, verification code, and an 8+ character password are required.' },
      { status: 400 }
    );
  }

  const db = getDb();
  const nowIso = new Date().toISOString();

  // Verify pre-approved list
  const approvedRow = db
    .prepare(`SELECT * FROM approved_emails WHERE lower(trim(email)) = ? LIMIT 1`)
    .get(email) as Record<string, unknown> | undefined;

  if (!approvedRow || String(approvedRow.status) === 'revoked') {
    return NextResponse.json(
      {
        error:
          'Your email address has not been authorised to register on My Rose. Please contact the administrator.',
      },
      { status: 403 }
    );
  }

  const existingUserCheck = db
    .prepare(`SELECT id, password_hash FROM users WHERE lower(trim(email)) = ? LIMIT 1`)
    .get(email) as { id: string; password_hash: string } | undefined;

  if (
    String(approvedRow.status) === 'registered' ||
    (Boolean(existingUserCheck) &&
      String(existingUserCheck?.password_hash) !== AWAITING_SIGN_IN_PASSWORD_SENTINEL)
  ) {
    return NextResponse.json(
      { error: 'This email address has already been used to register a member account.' },
      { status: 409 }
    );
  }

  // Verify OTP code or magic link token
  let codeRow: Record<string, unknown> | undefined;
  if (body.token) {
    codeRow = db
      .prepare(
        `SELECT * FROM verification_codes
         WHERE email = ? AND magic_token = ? AND purpose = 'member_register' AND used_at IS NULL AND expires_at > ?
         LIMIT 1`
      )
      .get(email, body.token.trim(), nowIso) as Record<string, unknown> | undefined;
  } else if (body.code) {
    codeRow = db
      .prepare(
        `SELECT * FROM verification_codes
         WHERE email = ? AND code = ? AND purpose = 'member_register' AND used_at IS NULL AND expires_at > ?
         ORDER BY created_at DESC LIMIT 1`
      )
      .get(email, body.code.trim(), nowIso) as Record<string, unknown> | undefined;
  }

  if (!codeRow) {
    return NextResponse.json(
      { error: 'Invalid or expired verification code. Please request a new code.' },
      { status: 400 }
    );
  }

  let userId = existingUserCheck?.id || crypto.randomUUID();

  db.exec('BEGIN IMMEDIATE TRANSACTION;');
  try {
    db.prepare(`UPDATE verification_codes SET used_at = ? WHERE id = ?`).run(
      nowIso,
      String(codeRow.id)
    );

    const provisioned = ensureAuthorisedMemberAccount({
      email,
      fullName,
      passwordHash: hashPassword(password),
      existingUserId: existingUserCheck?.id || null,
      forceAuthorise: true,
      dbOverride: db,
    });
    userId = provisioned.userId;

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    const msg = err instanceof Error ? err.message : 'Member registration failed.';
    return NextResponse.json({ error: msg }, { status: 500 });
  }

  await createSessionCookie(userId);

  const settings = getPlatformSettings();
  await sendPlatformNotification({
    userId,
    recipientEmail: email,
    eventType: 'registration_completed',
    subject: 'Welcome to My Rose — Complete Your Member Application',
    bodyText: `Hello ${fullName},\n\nYour My Rose member account has been verified and created. Please complete your profile application at your convenience — your progress saves automatically.`,
    actionUrl: `${req.nextUrl.origin}/member/application`,
  });

  await sendPlatformNotification({
    recipientEmail: settings.adminEmail,
    eventType: 'registration_completed',
    subject: `Member Registration Completed: ${email}`,
    bodyText: `Pre-approved female member ${fullName} (${email}) has completed account registration and started her profile application.`,
    actionUrl: `${req.nextUrl.origin}/admin/applications`,
  });

  await flushToSupabase([
    'users',
    'approved_emails',
    'verification_codes',
    'member_profiles',
    'private_member_details',
    'profile_applications',
    'notifications',
  ]);

  return NextResponse.json({
    ok: true,
    redirectTo: '/member/application',
  });
}
