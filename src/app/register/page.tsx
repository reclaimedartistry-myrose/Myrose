import { redirect } from 'next/navigation';
import { getAuthContext } from '@/lib/auth';
import { getGoogleClientId } from '@/lib/google-auth-utils';
import { RomanticAuth3DWall } from '@/components/RomanticAuth3DWall';

export const dynamic = 'force-dynamic';

export default async function CustomerRegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const sp = await searchParams;
  const ctx = await getAuthContext();

  if (ctx.user) {
    if (ctx.user.role === 'member') redirect('/member/dashboard');
    redirect(sp.next?.startsWith('/') ? sp.next : '/');
  }

  return (
    <RomanticAuth3DWall
      initialMode="signup"
      nextRedirect={sp.next || null}
      googleClientId={getGoogleClientId() || null}
    />
  );
}
