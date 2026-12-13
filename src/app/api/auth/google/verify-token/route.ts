import { NextRequest, NextResponse } from 'next/server';
import {
  attachSessionAndPassCookies,
  getGoogleClientId,
  resolvePostAuthDestination,
  sanitizeNextRedirect,
  upsertVerifiedGoogleUser,
} from '@/lib/google-auth-utils';
import { verifySignedPayload } from '@/lib/security';
import {
  ensureSupabaseHydrated,
  flushToSupabase,
} from '@/lib/supabase/persistence';

export async function POST(req: NextRequest) {
  try {
    const clientId = getGoogleClientId();
    if (!clientId) {
      return NextResponse.json(
        { error: 'Google OAuth Client ID is not configured yet.' },
        { status: 503 }
      );
    }

    const body = await req.json();
    const idToken = typeof body?.idToken === 'string' ? body.idToken.trim() : '';
    const stateFromClient = typeof body?.state === 'string' ? body.state.trim() : '';
    let inviteToken =
      typeof body?.inviteToken === 'string' && body.inviteToken.trim()
        ? body.inviteToken.trim()
        : req.cookies.get('myrose_member_invite')?.value || null;
    const requestedNext = sanitizeNextRedirect(
      typeof body?.next === 'string' ? body.next : '/'
    );

    if (!idToken) {
      return NextResponse.json({ error: 'Missing Google credential token.' }, { status: 400 });
    }

    let nextPath = requestedNext;
    const savedState = req.cookies.get('myrose_google_oauth_state')?.value;
    if (stateFromClient) {
      if (savedState && savedState !== stateFromClient) {
        return NextResponse.json(
          { error: 'Google sign-in session changed. Please try again.' },
          { status: 400 }
        );
      }
      const parsedState = verifySignedPayload<{ next?: string; invite?: string | null }>(
        stateFromClient
      );
      if (parsedState?.next) {
        nextPath = sanitizeNextRedirect(parsedState.next);
      }
      if (!inviteToken && parsedState?.invite) {
        inviteToken = parsedState.invite;
      }
    }

    const verifyUrl = new URL('https://oauth2.googleapis.com/tokeninfo');
    verifyUrl.searchParams.set('id_token', idToken);

    const verifyRes = await fetch(verifyUrl.toString(), { cache: 'no-store' });
    if (!verifyRes.ok) {
      return NextResponse.json(
        { error: 'Google credential verification failed. Please select your account again.' },
        { status: 401 }
      );
    }

    const tokenInfo = (await verifyRes.json()) as {
      aud?: string;
      iss?: string;
      email?: string;
      email_verified?: string | boolean;
      name?: string;
      given_name?: string;
      exp?: string;
      nonce?: string;
    };

    if (tokenInfo.aud !== clientId) {
      return NextResponse.json(
        { error: 'Google token audience mismatch.' },
        { status: 401 }
      );
    }

    if (
      tokenInfo.iss !== 'https://accounts.google.com' &&
      tokenInfo.iss !== 'accounts.google.com'
    ) {
      return NextResponse.json(
        { error: 'Invalid Google token issuer.' },
        { status: 401 }
      );
    }

    const isEmailVerified =
      tokenInfo.email_verified === true || tokenInfo.email_verified === 'true';
    if (!tokenInfo.email || !isEmailVerified) {
      return NextResponse.json(
        { error: 'Google did not return a verified email address for the selected account.' },
        { status: 401 }
      );
    }

    if (tokenInfo.exp && Number(tokenInfo.exp) * 1000 < Date.now()) {
      return NextResponse.json(
        { error: 'Google sign-in token expired. Please try again.' },
        { status: 401 }
      );
    }

    const expectedNonce = req.cookies.get('myrose_google_oauth_nonce')?.value;
    if (stateFromClient && expectedNonce && tokenInfo.nonce && tokenInfo.nonce !== expectedNonce) {
      return NextResponse.json(
        { error: 'Google sign-in nonce mismatch. Please try again.' },
        { status: 401 }
      );
    }

    await ensureSupabaseHydrated();

    const { userId, userRole, hasActivePass } = upsertVerifiedGoogleUser({
      email: tokenInfo.email,
      rawName: tokenInfo.name || tokenInfo.given_name,
      inviteToken,
    });

    await flushToSupabase([
      'users',
      'admin_users',
      'approved_emails',
      'member_profiles',
      'private_member_details',
      'profile_applications',
    ]);

    const redirectPath = resolvePostAuthDestination({
      role: userRole,
      hasActivePass,
      requestedNext: nextPath,
    });

    const res = NextResponse.json({ ok: true, role: userRole, redirectTo: redirectPath });
    await attachSessionAndPassCookies(res, userId, userRole);
    return res;
  } catch (err) {
    const message = err instanceof Error ? err.message : '';
    if (message === 'ACCOUNT_SUSPENDED') {
      return NextResponse.json(
        { error: 'This account is currently suspended. Contact support.' },
        { status: 403 }
      );
    }
    if (message === 'ACCESS_REVOKED') {
      return NextResponse.json(
        { error: 'Your Rose Member authorisation has been revoked by the Administrator.' },
        { status: 403 }
      );
    }
    return NextResponse.json(
      { error: 'Unable to complete Google sign-in right now.' },
      { status: 500 }
    );
  }
}
