import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getRequestOrigin } from '@/lib/google-auth-utils';
import { signPayload } from '@/lib/security';

export function isLiveGoogleOAuthConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID &&
      process.env.GOOGLE_CLIENT_ID.trim().length > 5 &&
      process.env.GOOGLE_CLIENT_SECRET &&
      process.env.GOOGLE_CLIENT_SECRET.trim().length > 5
  );
}

export async function GET(req: NextRequest) {
  const origin = getRequestOrigin(req);
  const nextPath = req.nextUrl.searchParams.get('next') || '/';
  const safeNext = nextPath.startsWith('/') && !nextPath.startsWith('//') ? nextPath : '/';

  if (!isLiveGoogleOAuthConfigured()) {
    const chooserUrl = new URL('/auth/google', origin);
    chooserUrl.searchParams.set('next', safeNext);
    return NextResponse.redirect(chooserUrl);
  }

  const nonce = crypto.randomBytes(16).toString('hex');
  const stateToken = signPayload({
    nonce,
    next: safeNext,
    exp: Date.now() + 10 * 60_000,
  });

  const redirectUri = `${origin}/api/auth/google/callback`;
  const googleUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  googleUrl.searchParams.set('client_id', process.env.GOOGLE_CLIENT_ID!.trim());
  googleUrl.searchParams.set('redirect_uri', redirectUri);
  googleUrl.searchParams.set('response_type', 'code');
  googleUrl.searchParams.set('scope', 'openid email profile');
  googleUrl.searchParams.set('prompt', 'select_account');
  googleUrl.searchParams.set('state', stateToken);

  const res = NextResponse.redirect(googleUrl);
  res.cookies.set('myrose_google_oauth_state', stateToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 600,
  });
  return res;
}
