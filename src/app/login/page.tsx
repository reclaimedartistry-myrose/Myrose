import { redirect } from 'next/navigation';
import { getAuthContext } from '@/lib/auth';
import { isConfiguredAdminEmail } from '@/lib/db';
import { getGoogleClientId } from '@/lib/google-auth-utils';
import { verifySignedPayload } from '@/lib/security';
import { RomanticAuth3DWall } from '@/components/RomanticAuth3DWall';

export const dynamic = 'force-dynamic';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{
    next?: string;
    auth_error?: string;
    violation?: string;
    invite?: string;
  }>;
}) {
  const sp = await searchParams;
  const inviteToken = sp.invite?.trim() || null;
  const verifiedInvite = inviteToken
    ? verifySignedPayload<{ email?: string; purpose?: string }>(inviteToken)
    : null;
  const inviteEmail =
    verifiedInvite?.purpose === 'member_invite' && verifiedInvite.email
      ? verifiedInvite.email.toLowerCase().trim()
      : null;

  const ctx = await getAuthContext();

  if (ctx.user) {
    if (
      inviteEmail &&
      inviteToken &&
      ctx.user.email.toLowerCase().trim() === inviteEmail &&
      !isConfiguredAdminEmail(inviteEmail)
    ) {
      redirect(`/api/auth/claim-invite?invite=${encodeURIComponent(inviteToken)}`);
    }

    if (ctx.user.role === 'member') redirect('/member/dashboard');
    if (ctx.isAdmin) redirect('/admin');
    if (!inviteEmail) {
      redirect(sp.next?.startsWith('/') ? sp.next : '/');
    }
  }

  const revokedMessage =
    sp.violation === 'revoked'
      ? 'You have been logged out and your 24-hour access pass has been revoked after repeated capture attempts. Sign in and pay again to restore access.'
      : null;

  return (
    <RomanticAuth3DWall
      initialMode="signin"
      nextRedirect={sp.next || null}
      authError={revokedMessage || sp.auth_error || null}
      googleClientId={getGoogleClientId() || null}
      inviteToken={inviteEmail ? inviteToken : null}
      invitedEmail={inviteEmail}
    />
  );
}
