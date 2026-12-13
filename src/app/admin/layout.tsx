import { redirect } from 'next/navigation';
import { getAuthContext } from '@/lib/auth';

/**
 * Strict Admin Route Boundary:
 * Roses (role === 'member') and Customers (role === 'customer') are strictly
 * blocked from viewing ANY /admin/* screen (including /admin/login while signed in).
 */
export default async function AdminBoundaryLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await getAuthContext();

  if (ctx.user && !ctx.isAdmin) {
    if (ctx.user.role === 'member') {
      redirect('/member/dashboard');
    }
    redirect('/account');
  }

  return <>{children}</>;
}
