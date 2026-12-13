import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import {
  checkRateLimit,
  generateOtpCode,
  generateSecureToken,
  hashPassword,
} from '@/lib/security';
import { sendPlatformNotification } from '@/lib/email';
import {
  ensureSupabaseHydrated,
  flushToSupabase,
} from '@/lib/supabase/persistence';

export async function POST(req: NextRequest) {
  await ensureSupabaseHydrated();
  const ip = req.headers.get('x-forwarded-for') || 'local';
  const rl = checkRateLimit(`pwd-reset:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Please wait ${rl.retryAfterSeconds}s before trying again.` },
      { status: 429 }
    );
  }

  const body = (await req.json()) as {
    action: 'request' | 'confirm';
    email?: string;
    code?: string;
    newPassword?: string;
  };

  const db = getDb();
  const nowIso = new Date().toISOString();

  if (body.action === 'request') {
    const email = (body.email || '').toLowerCase().trim();
    if (!email) {
      return NextResponse.json({ error: 'Please enter your email address.' }, { status: 400 });
    }

    const userRow = db
      .prepare(`SELECT id, full_name FROM users WHERE email = ? LIMIT 1`)
      .get(email) as { id: string; full_name: string } | undefined;

    if (!userRow) {
      // Avoid account enumeration while staying helpful
      return NextResponse.json({
        ok: true,
        message: 'If an account exists for that email, a password recovery code has been sent.',
      });
    }

    const code = generateOtpCode();
    const magicToken = generateSecureToken(24);
    const expiresAt = new Date(Date.now() + 20 * 60_000).toISOString();

    db.prepare(
      `INSERT INTO verification_codes (id, email, purpose, code, magic_token, expires_at, created_at)
       VALUES (?, ?, 'password_reset', ?, ?, ?, ?)`
    ).run(crypto.randomUUID(), email, code, magicToken, expiresAt, nowIso);

    await sendPlatformNotification({
      userId: userRow.id,
      recipientEmail: email,
      eventType: 'password_reset',
      subject: 'My Rose password recovery code',
      bodyText: `Hello ${userRow.full_name},\n\nYour password recovery code is: ${code}\nThis code expires in 20 minutes.`,
      otpPreview: code,
    });

    await flushToSupabase(['verification_codes', 'notifications']);

    return NextResponse.json({
      ok: true,
      message: 'A 6-digit recovery code has been sent to your email.',
    });
  }

  if (body.action === 'confirm') {
    const email = (body.email || '').toLowerCase().trim();
    const code = (body.code || '').trim();
    const newPassword = body.newPassword || '';

    if (!email || !code || newPassword.length < 8) {
      return NextResponse.json(
        { error: 'Valid email, recovery code, and an 8+ character password are required.' },
        { status: 400 }
      );
    }

    const rec = db
      .prepare(
        `SELECT id FROM verification_codes
         WHERE email = ? AND code = ? AND purpose = 'password_reset' AND used_at IS NULL AND expires_at > ?
         ORDER BY created_at DESC LIMIT 1`
      )
      .get(email, code, nowIso) as { id: string } | undefined;

    if (!rec) {
      return NextResponse.json(
        { error: 'Invalid or expired recovery code.' },
        { status: 400 }
      );
    }

    db.prepare(`UPDATE verification_codes SET used_at = ? WHERE id = ?`).run(nowIso, rec.id);
    db.prepare(`UPDATE users SET password_hash = ?, updated_at = ? WHERE email = ?`).run(
      hashPassword(newPassword),
      nowIso,
      email
    );

    await flushToSupabase(['users', 'verification_codes']);

    return NextResponse.json({
      ok: true,
      message: 'Your password has been updated. You may now sign in.',
    });
  }

  return NextResponse.json({ error: 'Invalid action.' }, { status: 400 });
}
