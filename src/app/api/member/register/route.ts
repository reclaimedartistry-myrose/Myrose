import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getDb, getPlatformSettings } from '@/lib/db';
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
    .prepare(`SELECT * FROM approved_emails WHERE email = ? LIMIT 1`)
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

  if (String(approvedRow.status) === 'registered' || approvedRow.used_by_user_id) {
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

  const userId = crypto.randomUUID();
  const profileId = crypto.randomUUID();
  const appId = crypto.randomUUID();

  db.exec('BEGIN IMMEDIATE TRANSACTION;');
  try {
    const existing = db.prepare(`SELECT 1 FROM users WHERE email = ?`).get(email);
    if (existing) {
      db.exec('ROLLBACK;');
      return NextResponse.json(
        { error: 'An account with this email already exists.' },
        { status: 409 }
      );
    }

    db.prepare(`UPDATE verification_codes SET used_at = ? WHERE id = ?`).run(
      nowIso,
      String(codeRow.id)
    );

    db.prepare(
      `INSERT INTO users (
         id, email, password_hash, full_name, role, gender,
         preferred_location, email_verified, age_verified, is_active, created_at, updated_at
       ) VALUES (?, ?, ?, ?, 'member', 'Female', 'Uyo, Akwa Ibom', 1, 0, 1, ?, ?)`
    ).run(userId, email, hashPassword(password), fullName, nowIso, nowIso);

    db.prepare(
      `UPDATE approved_emails
       SET status = 'registered', used_by_user_id = ?, used_at = ?
       WHERE id = ?`
    ).run(userId, nowIso, String(approvedRow.id));

    db.prepare(
      `INSERT INTO member_profiles (
         id, user_id, nickname, age, general_location, state, lga, status, created_at, updated_at
       ) VALUES (?, ?, ?, 18, 'Uyo, Akwa Ibom', 'Akwa Ibom', 'Uyo', 'draft', ?, ?)`
    ).run(profileId, userId, fullName.split(' ')[0] || 'Rose', nowIso, nowIso);

    db.prepare(
      `INSERT INTO private_member_details (id, user_id, updated_at) VALUES (?, ?, ?)`
    ).run(crypto.randomUUID(), userId, nowIso);

    db.prepare(
      `INSERT INTO profile_applications (
         id, user_id, profile_id, status, draft_json, last_saved_at, created_at, updated_at
       ) VALUES (?, ?, ?, 'draft', '{}', ?, ?, ?)`
    ).run(appId, userId, profileId, nowIso, nowIso, nowIso);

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
