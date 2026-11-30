import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getActiveMembershipForUser, getDb } from '@/lib/db';
import {
  attachSessionAndPassCookies,
  deriveDisplayNameFromEmail,
  resolvePostAuthDestination,
} from '@/lib/google-auth-utils';
import { checkRateLimit, hashPassword, verifyPassword } from '@/lib/security';
import { isLiveGoogleOAuthConfigured } from '@/app/api/auth/google/route';

export async function POST(req: NextRequest) {
  if (isLiveGoogleOAuthConfigured()) {
    return NextResponse.json(
      { error: 'Live Google OAuth is active; redirecting to Google...', redirectTo: '/api/auth/google' },
      { status: 400 }
    );
  }

  const ip = req.headers.get('x-forwarded-for') || 'local';
  const rl = checkRateLimit(`google-sbx:${ip}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Please wait ${rl.retryAfterSeconds}s before trying again.` },
      { status: 429 }
    );
  }

  const body = (await req.json()) as {
    email?: string;
    fullName?: string;
    adminPassword?: string;
    confirmAdult?: boolean;
    next?: string;
  };

  const email = (body.email || '').toLowerCase().trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json(
      { error: 'Please enter a valid Google email address.' },
      { status: 400 }
    );
  }

  if (body.confirmAdult === false) {
    return NextResponse.json(
      { error: 'Please confirm that you are at least 18 years old to continue.' },
      { status: 400 }
    );
  }

  const fullName = deriveDisplayNameFromEmail(body.fullName, email);
  const db = getDb();
  const nowIso = new Date().toISOString();

  const existing = db
    .prepare(`SELECT id, role, is_active, full_name, password_hash FROM users WHERE email = ? LIMIT 1`)
    .get(email) as
    | {
        id: string;
        role: string;
        is_active: number;
        full_name: string;
        password_hash: string;
      }
    | undefined;

  let userId: string;
  let role = 'customer';
  let resolvedName = fullName;

  if (existing) {
    if (Number(existing.is_active) !== 1) {
      return NextResponse.json(
        { error: 'This account has been suspended. Please contact support.' },
        { status: 403 }
      );
    }

    // Protect administrator accounts when live Google OAuth keys are not yet configured
    if (existing.role === 'admin') {
      if (!body.adminPassword || !verifyPassword(body.adminPassword, existing.password_hash)) {
        return NextResponse.json(
          {
            error: 'Please enter your administrator password to verify staff access.',
            requiresAdminPassword: true,
          },
          { status: 401 }
        );
      }
    }

    userId = existing.id;
    role = existing.role;
    resolvedName = existing.full_name || fullName;

    db.prepare(
      `UPDATE users
       SET email_verified = 1,
           age_verified = 1,
           age_verified_at = COALESCE(age_verified_at, ?),
           updated_at = ?
       WHERE id = ?`
    ).run(nowIso, nowIso, userId);
  } else {
    userId = crypto.randomUUID();
    const randomPassHash = hashPassword(crypto.randomBytes(24).toString('hex'));
    db.prepare(
      `INSERT INTO users (
         id, email, password_hash, full_name, role, gender, date_of_birth,
         preferred_location, email_verified, age_verified, age_verified_at,
         is_active, created_at, updated_at
       ) VALUES (?, ?, ?, ?, 'customer', 'Prefer not to say', '1996-01-01', 'Uyo, Akwa Ibom', 1, 1, ?, 1, ?, ?)`
    ).run(userId, email, randomPassHash, fullName, nowIso, nowIso, nowIso);
  }

  const hasActivePass =
    role === 'customer' ? Boolean(getActiveMembershipForUser(userId)) : false;
  const redirectTo = resolvePostAuthDestination({
    role,
    hasActivePass,
    requestedNext: body.next,
  });

  const res = NextResponse.json({
    ok: true,
    redirectTo,
    account: {
      email,
      fullName: resolvedName,
    },
  });
  await attachSessionAndPassCookies(res, userId, role);
  return res;
}
