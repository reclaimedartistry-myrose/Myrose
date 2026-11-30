import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { createSessionCookie } from '@/lib/auth';
import { checkRateLimit, hashPassword, sanitizeText } from '@/lib/security';
import { isLiveGoogleOAuthConfigured } from '@/app/api/auth/google/route';

export async function POST(req: NextRequest) {
  if (isLiveGoogleOAuthConfigured()) {
    return NextResponse.json(
      { error: 'Live Google OAuth is active; use /api/auth/google.' },
      { status: 400 }
    );
  }

  const ip = req.headers.get('x-forwarded-for') || 'local';
  const rl = checkRateLimit(`google-sbx:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Please wait ${rl.retryAfterSeconds}s before trying again.` },
      { status: 429 }
    );
  }

  const body = (await req.json()) as {
    email?: string;
    fullName?: string;
    confirmAdult?: boolean;
    next?: string;
  };

  const email = (body.email || '').toLowerCase().trim();
  const fullName = sanitizeText(body.fullName || email.split('@')[0], 120);

  if (!email || !email.includes('@')) {
    return NextResponse.json(
      { error: 'Please enter a valid Google email address.' },
      { status: 400 }
    );
  }

  if (!body.confirmAdult) {
    return NextResponse.json(
      { error: 'Please confirm that you are at least 18 years old to continue.' },
      { status: 400 }
    );
  }

  const db = getDb();
  const nowIso = new Date().toISOString();

  const existing = db
    .prepare(`SELECT id, role, is_active FROM users WHERE email = ? LIMIT 1`)
    .get(email) as { id: string; role: string; is_active: number } | undefined;

  let userId: string;
  let role = 'customer';

  if (existing) {
    if (Number(existing.is_active) !== 1) {
      return NextResponse.json(
        { error: 'This account has been suspended. Please contact support.' },
        { status: 403 }
      );
    }
    userId = existing.id;
    role = existing.role;
    db.prepare(
      `UPDATE users SET email_verified = 1, age_verified = 1, age_verified_at = COALESCE(age_verified_at, ?), updated_at = ? WHERE id = ?`
    ).run(nowIso, nowIso, userId);
  } else {
    userId = crypto.randomUUID();
    const randomPassHash = hashPassword(crypto.randomBytes(24).toString('hex'));
    db.prepare(
      `INSERT INTO users (
         id, email, password_hash, full_name, role, gender, date_of_birth,
         preferred_location, email_verified, age_verified, age_verified_at,
         is_active, created_at, updated_at
       ) VALUES (?, ?, ?, ?, 'customer', 'Male', '1995-06-15', 'Uyo, Akwa Ibom', 1, 1, ?, 1, ?, ?)`
    ).run(userId, email, randomPassHash, fullName, nowIso, nowIso, nowIso);
  }

  await createSessionCookie(userId);

  const redirectTo =
    role === 'admin'
      ? body.next?.startsWith('/admin')
        ? body.next
        : '/'
      : role === 'member'
        ? '/member/dashboard'
        : body.next?.startsWith('/')
          ? body.next
          : '/';

  return NextResponse.json({ ok: true, redirectTo });
}
