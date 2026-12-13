import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import {
  attachSessionAndPassCookies,
  getGoogleClientId,
  getGoogleClientSecret,
  getRequestOrigin,
  resolvePostAuthDestination,
  upsertVerifiedGoogleUser,
} from '@/lib/google-auth-utils';
import { verifySignedPayload } from '@/lib/security';
import {
  ensureSupabaseHydrated,
  flushToSupabase,
} from '@/lib/supabase/persistence';

function redirectWithAuthError(origin: string, message: string): NextResponse {
  const url = new URL('/login', origin);
  url.searchParams.set('auth_error', message);
  const res = NextResponse.redirect(url);
  res.cookies.delete('myrose_google_oauth_state');
  res.cookies.delete('myrose_google_oauth_nonce');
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
    return redirectWithAuthError(
      origin,
      'Missing Google authorization response. Please try again.'
    );
  }

  if (savedState && savedState !== state) {
    return redirectWithAuthError(origin, 'Google sign-in session changed. Please try again.');
  }

  const parsedState = verifySignedPayload<{ next?: string; invite?: string | null }>(state);
  if (!parsedState) {
    return redirectWithAuthError(origin, 'Google sign-in session expired. Please try again.');
  }

  const clientId = getGoogleClientId();
  const clientSecret = getGoogleClientSecret();
  if (!clientId || !clientSecret) {
    return redirectWithAuthError(origin, 'Google OAuth credentials are not configured.');
  }

  try {
    await ensureSupabaseHydrated();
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
      return redirectWithAuthError(
        origin,
        'Could not verify Google sign-in token. Please try again.'
      );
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

    const { userId, userRole, hasActivePass } = upsertVerifiedGoogleUser({
      email: profile.email,
      rawName: profile.name,
      inviteToken: parsedState.invite || cookieStore.get('myrose_member_invite')?.value || null,
    });

    const targetPath = resolvePostAuthDestination({
      role: userRole,
      hasActivePass,
      requestedNext: parsedState.next,
    });

    await flushToSupabase([
      'users',
      'admin_users',
      'approved_emails',
      'member_profiles',
      'private_member_details',
      'profile_applications',
    ]);

    const destUrl = new URL(targetPath, origin);
    destUrl.searchParams.set('toast', 'google_logged_in');
    const res = NextResponse.redirect(destUrl);
    await attachSessionAndPassCookies(res, userId, userRole);
    return res;
  } catch (err) {
    const message = err instanceof Error ? err.message : '';
    if (message === 'ACCOUNT_SUSPENDED') {
      return redirectWithAuthError(
        origin,
        'This account is currently suspended. Contact support.'
      );
    }
    if (message === 'ACCESS_REVOKED') {
      return redirectWithAuthError(
        origin,
        'Your Rose Member authorisation has been revoked by the Administrator.'
      );
    }
    return redirectWithAuthError(origin, 'Network error talking to Google. Please try again.');
  }
}
