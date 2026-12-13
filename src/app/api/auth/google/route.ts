import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { MEMBER_INVITE_COOKIE_NAME } from '@/lib/auth';
import {
  getGoogleClientId,
  getRequestOrigin,
  isLiveGoogleOAuthConfigured,
  sanitizeNextRedirect,
} from '@/lib/google-auth-utils';
import { signPayload } from '@/lib/security';

export async function GET(req: NextRequest) {
  const origin = getRequestOrigin(req);
  const safeNext = sanitizeNextRedirect(req.nextUrl.searchParams.get('next'));
  const inviteParam =
    req.nextUrl.searchParams.get('invite')?.trim() ||
    req.cookies.get(MEMBER_INVITE_COOKIE_NAME)?.value ||
    null;
  const clientId = getGoogleClientId();

  if (!clientId) {
    const loginUrl = new URL('/login', origin);
    loginUrl.searchParams.set(
      'auth_error',
      'Google OAuth Client ID is not configured yet. Please complete Google Cloud OAuth setup or sign in below.'
    );
    if (safeNext !== '/') {
      loginUrl.searchParams.set('next', safeNext);
    }
    return NextResponse.redirect(loginUrl);
  }

  const nonce = crypto.randomBytes(16).toString('hex');
  const stateToken = signPayload({
    nonce,
    next: safeNext,
    invite: inviteParam,
    exp: Date.now() + 10 * 60_000,
  });

  const googleUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  googleUrl.searchParams.set('client_id', clientId);
  googleUrl.searchParams.set('scope', 'openid email profile');
  // Always pull the Google accounts already signed in on the user's device and ask them to choose
  googleUrl.searchParams.set('prompt', 'select_account');
  googleUrl.searchParams.set('state', stateToken);

  const hasSecret = isLiveGoogleOAuthConfigured();
  if (hasSecret) {
    googleUrl.searchParams.set('redirect_uri', `${origin}/api/auth/google/callback`);
    googleUrl.searchParams.set('response_type', 'code');
    googleUrl.searchParams.set('access_type', 'online');
  } else {
    // Client-ID-only OIDC ID-token mode (still opens real accounts.google.com native Account Chooser)
    googleUrl.searchParams.set('redirect_uri', `${origin}/auth/google`);
    googleUrl.searchParams.set('response_type', 'id_token');
    googleUrl.searchParams.set('nonce', nonce);
  }

  const isSecure = origin.startsWith('https://') || process.env.NODE_ENV === 'production';
  const res = NextResponse.redirect(googleUrl);

  res.cookies.set('myrose_google_oauth_state', stateToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecure,
    path: '/',
    maxAge: 600,
  });

  if (!hasSecret) {
    res.cookies.set('myrose_google_oauth_nonce', nonce, {
      httpOnly: true,
      sameSite: 'lax',
      secure: isSecure,
      path: '/',
      maxAge: 600,
    });
  }

  return res;
}
