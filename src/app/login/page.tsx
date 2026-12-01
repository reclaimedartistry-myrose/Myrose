import { redirect } from 'next/navigation';
import { getAuthContext } from '@/lib/auth';
import { getGoogleClientId } from '@/lib/google-auth-utils';
import { RomanticAuth3DWall } from '@/components/RomanticAuth3DWall';

export const dynamic = 'force-dynamic';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; auth_error?: string; violation?: string }>;
}) {
  const sp = await searchParams;
  const ctx = await getAuthContext();

  if (ctx.user) {
    if (ctx.user.role === 'member') redirect('/member/dashboard');
    redirect(sp.next?.startsWith('/') ? sp.next : '/');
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
    />
  );
}
