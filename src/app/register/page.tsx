import { redirect } from 'next/navigation';
import { getAuthContext } from '@/lib/auth';
import { getGoogleClientId } from '@/lib/google-auth-utils';
import { verifySignedPayload } from '@/lib/security';
import { RomanticAuth3DWall } from '@/components/RomanticAuth3DWall';

export const dynamic = 'force-dynamic';

export default async function CustomerRegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; invite?: string }>;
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
    if (ctx.user.role === 'member') redirect('/member/dashboard');
    if (ctx.isAdmin) redirect('/admin');
    if (!inviteEmail) {
      redirect(sp.next?.startsWith('/') ? sp.next : '/');
    }
  }

  return (
    <RomanticAuth3DWall
      initialMode="signup"
      nextRedirect={sp.next || null}
      googleClientId={getGoogleClientId() || null}
      inviteToken={inviteEmail ? inviteToken : null}
      invitedEmail={inviteEmail}
    />
  );
}
