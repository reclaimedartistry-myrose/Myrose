import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/auth';
import {
  ensureAuthorisedMemberAccount,
  isConfiguredAdminEmail,
  isEmailRevokedForMember,
} from '@/lib/db';
import { attachSessionAndPassCookies, getRequestOrigin } from '@/lib/google-auth-utils';
import { verifySignedPayload } from '@/lib/security';
import { flushToSupabase } from '@/lib/supabase/persistence';

export async function GET(req: NextRequest) {
  const origin = getRequestOrigin(req);
  const inviteToken = req.nextUrl.searchParams.get('invite')?.trim() || '';
  const verified = inviteToken
    ? verifySignedPayload<{ email?: string; purpose?: string }>(inviteToken)
    : null;
  const inviteEmail =
    verified?.purpose === 'member_invite' && verified.email
      ? verified.email.toLowerCase().trim()
      : null;

  if (!inviteEmail || isConfiguredAdminEmail(inviteEmail)) {
    return NextResponse.redirect(new URL('/login', origin));
  }

  const ctx = await getAuthContext();
  if (isEmailRevokedForMember(inviteEmail)) {
    const revokedUrl = new URL('/login', origin);
    revokedUrl.searchParams.set(
      'error',
      'Your Rose Member authorisation has been revoked by the Administrator.'
    );
    return NextResponse.redirect(revokedUrl);
  }
  if (!ctx.user || ctx.user.email.toLowerCase().trim() !== inviteEmail) {
    const loginUrl = new URL('/login', origin);
    loginUrl.searchParams.set('invite', inviteToken);
    return NextResponse.redirect(loginUrl);
  }

  const provisioned = ensureAuthorisedMemberAccount({
    email: inviteEmail,
    fullName: ctx.user.fullName,
    existingUserId: ctx.user.id,
    forceAuthorise: true,
  });

  await flushToSupabase([
    'users',
    'approved_emails',
    'member_profiles',
    'private_member_details',
    'profile_applications',
  ]);

  const dest = new URL('/member/dashboard?toast=logged_in', origin);
  const res = NextResponse.redirect(dest);
  await attachSessionAndPassCookies(res, provisioned.userId, 'member');
  return res;
}
