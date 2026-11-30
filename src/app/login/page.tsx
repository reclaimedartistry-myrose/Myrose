import { redirect } from 'next/navigation';
import { getAuthContext } from '@/lib/auth';
import { RomanticAuth3DWall } from '@/components/RomanticAuth3DWall';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; auth_error?: string }>;
}) {
  const sp = await searchParams;
  const ctx = await getAuthContext();

  if (ctx.user) {
    if (ctx.isAdmin) redirect('/admin');
    if (ctx.user.role === 'member') redirect('/member/dashboard');
    redirect(sp.next?.startsWith('/') ? sp.next : '/');
  }

  return (
    <RomanticAuth3DWall
      initialMode="signin"
      nextRedirect={sp.next || null}
      authError={sp.auth_error || null}
    />
  );
}
