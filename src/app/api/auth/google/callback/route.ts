import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { createSessionCookie } from '@/lib/auth';
import { hashPassword, sanitizeText, verifySignedPayload } from '@/lib/security';

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get('code');
  const state = req.nextUrl.searchParams.get('state');
  const cookieStore = await cookies();
  const savedState = cookieStore.get('myrose_google_oauth_state')?.value;
  cookieStore.delete('myrose_google_oauth_state');

  if (!code || !state || !savedState || state !== savedState) {
    return NextResponse.redirect(new URL('/?auth_error=google_state_mismatch', req.nextUrl.origin));
  }

  const parsedState = verifySignedPayload<{ next?: string }>(state);
  if (!parsedState) {
    return NextResponse.redirect(new URL('/?auth_error=google_state_expired', req.nextUrl.origin));
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(new URL('/?auth_error=google_not_configured', req.nextUrl.origin));
  }

  try {
    const redirectUri = `${req.nextUrl.origin}/api/auth/google/callback`;
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });

    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenRes.ok || !tokenData.access_token) {
      return NextResponse.redirect(new URL('/?auth_error=google_token_failed', req.nextUrl.origin));
    }

    const profileRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const profile = (await profileRes.json()) as {
      email?: string;
      email_verified?: boolean;
      name?: string;
    };

    if (!profileRes.ok || !profile.email || !profile.email_verified) {
      return NextResponse.redirect(
        new URL('/?auth_error=google_unverified_email', req.nextUrl.origin)
      );
    }

    const email = profile.email.toLowerCase().trim();
    const fullName = sanitizeText(profile.name || email.split('@')[0], 120);
    const db = getDb();
    const nowIso = new Date().toISOString();

    const existing = db
      .prepare(`SELECT id, role, is_active FROM users WHERE email = ? LIMIT 1`)
      .get(email) as { id: string; role: string; is_active: number } | undefined;

    let userId: string;
    let userRole = 'customer';
    if (existing) {
      if (Number(existing.is_active) !== 1) {
        return NextResponse.redirect(
          new URL('/?auth_error=account_suspended', req.nextUrl.origin)
        );
      }
      userId = existing.id;
      userRole = existing.role;
      db.prepare(`UPDATE users SET email_verified = 1, updated_at = ? WHERE id = ?`).run(
        nowIso,
        userId
      );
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

    await createSessionCookie(userId);
    const targetPath =
      userRole === 'admin'
        ? parsedState.next?.startsWith('/admin')
          ? parsedState.next
          : '/admin'
        : userRole === 'member'
          ? '/member/dashboard'
          : parsedState.next?.startsWith('/')
            ? parsedState.next
            : '/';
    return NextResponse.redirect(new URL(targetPath, req.nextUrl.origin));
  } catch {
    return NextResponse.redirect(new URL('/?auth_error=google_oauth_failed', req.nextUrl.origin));
  }
}
