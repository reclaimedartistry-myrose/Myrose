import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { getActiveMembershipForUser, getDb } from '@/lib/db';
import {
  attachSessionAndPassCookies,
  deriveDisplayNameFromEmail,
  getRequestOrigin,
  resolvePostAuthDestination,
} from '@/lib/google-auth-utils';
import { hashPassword, verifySignedPayload } from '@/lib/security';

function redirectWithAuthError(origin: string, message: string): NextResponse {
  const url = new URL('/login', origin);
  url.searchParams.set('auth_error', message);
  const res = NextResponse.redirect(url);
  res.cookies.delete('myrose_google_oauth_state');
  return res;
}

export async function GET(req: NextRequest) {
  const origin = getRequestOrigin(req);
  const oauthError = req.nextUrl.searchParams.get('error');
  if (oauthError) {
    return redirectWithAuthError(
      origin,
      oauthError === 'access_denied'
        ? 'Google sign-in was cancelled. Tap Continue with Google whenever you are ready.'
        : 'Google sign-in could not be completed. Please try again.'
    );
  }

  const code = req.nextUrl.searchParams.get('code');
  const state = req.nextUrl.searchParams.get('state');
  const cookieStore = await cookies();
  const savedState = cookieStore.get('myrose_google_oauth_state')?.value;

  if (!code || !state) {
    return redirectWithAuthError(origin, 'Missing Google authorization response. Please try again.');
  }

  // Verify HMAC-signed state token (also enforce exact cookie match when present)
  if (savedState && savedState !== state) {
    return redirectWithAuthError(origin, 'Google sign-in session changed. Please try again.');
  }

  const parsedState = verifySignedPayload<{ next?: string }>(state);
  if (!parsedState) {
    return redirectWithAuthError(origin, 'Google sign-in session expired. Please try again.');
  }

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    return redirectWithAuthError(origin, 'Google OAuth credentials are not configured.');
  }

  try {
    const redirectUri = `${origin}/api/auth/google/callback`;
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
      return redirectWithAuthError(origin, 'Could not verify Google sign-in token. Please try again.');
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
      return redirectWithAuthError(
        origin,
        'Your Google account email must be verified to sign in.'
      );
    }

    const email = profile.email.toLowerCase().trim();
    const fullName = deriveDisplayNameFromEmail(profile.name, email);
    const db = getDb();
    const nowIso = new Date().toISOString();

    const adminEmails = (process.env.ADMIN_EMAILS || '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const isConfiguredAdmin = adminEmails.includes(email);

    const existing = db
      .prepare(`SELECT id, role, is_active FROM users WHERE email = ? LIMIT 1`)
      .get(email) as { id: string; role: string; is_active: number } | undefined;

    let userId: string;
    let userRole = isConfiguredAdmin ? 'admin' : 'customer';

    if (existing) {
      if (Number(existing.is_active) !== 1) {
        return redirectWithAuthError(origin, 'This account is currently suspended. Contact support.');
      }
      userId = existing.id;
      userRole = isConfiguredAdmin ? 'admin' : existing.role;
      db.prepare(
        `UPDATE users
         SET role = ?, email_verified = 1, age_verified = 1, age_verified_at = COALESCE(age_verified_at, ?), updated_at = ?
         WHERE id = ?`
      ).run(userRole, nowIso, nowIso, userId);
    } else {
      userId = crypto.randomUUID();
      const randomPassHash = hashPassword(crypto.randomBytes(24).toString('hex'));
      db.prepare(
        `INSERT INTO users (
           id, email, password_hash, full_name, role, gender, date_of_birth,
           preferred_location, email_verified, age_verified, age_verified_at,
           is_active, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, 'Prefer not to say', '1996-01-01', 'Uyo, Akwa Ibom', 1, 1, ?, 1, ?, ?)`
      ).run(userId, email, randomPassHash, fullName, userRole, nowIso, nowIso, nowIso);
    }

    if (userRole === 'admin') {
      db.prepare(
        `INSERT OR IGNORE INTO admin_users (id, user_id, is_super_admin, is_active, created_at)
         VALUES (?, ?, 1, 1, ?)`
      ).run(crypto.randomUUID(), userId, nowIso);
    }

    const hasActivePass =
      userRole === 'customer' ? Boolean(getActiveMembershipForUser(userId)) : false;
    const targetPath = resolvePostAuthDestination({
      role: userRole,
      hasActivePass,
      requestedNext: parsedState.next,
    });

    const res = NextResponse.redirect(new URL(targetPath, origin));
    await attachSessionAndPassCookies(res, userId, userRole);
    return res;
  } catch {
    return redirectWithAuthError(origin, 'Network error talking to Google. Please try again.');
  }
}
