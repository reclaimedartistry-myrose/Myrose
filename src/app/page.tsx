import { redirect } from 'next/navigation';
import { getAuthContext } from '@/lib/auth';
import { MinimalRoseCanvas } from '@/components/MinimalRoseCanvas';

export default async function HomePage() {
  const ctx = await getAuthContext();

  // Female member accounts proceed to their dedicated Member Hub
  if (ctx.user?.role === 'member') {
    redirect('/member/dashboard');
  }

  // Ensure email verification if a customer signed up with an unverified email
  if (ctx.user?.role === 'customer' && !ctx.user.emailVerified) {
    redirect(`/verify-email?email=${encodeURIComponent(ctx.user.email)}`);
  }

  return (
    <MinimalRoseCanvas
      isSignedIn={Boolean(ctx.user)}
      hasActivePass={Boolean(ctx.activeMembership)}
      isAdmin={ctx.isAdmin}
      userName={ctx.user?.fullName || null}
    />
  );
}
