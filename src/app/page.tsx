import { redirect } from 'next/navigation';
import { getAuthContext } from '@/lib/auth';
import { getAllLocations, getDb, getPlatformSettings } from '@/lib/db';
import { RomanticAuth3DWall } from '@/components/RomanticAuth3DWall';
import { CustomerLocationConcierge } from '@/components/CustomerLocationConcierge';

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ auth_error?: string; mode?: string }>;
}) {
  const sp = await searchParams;
  const ctx = await getAuthContext();

  // 1. Unauthenticated Arrival: Show the 3D Romantic Sign-In / Sign-Up Wall with Google Auth
  if (!ctx.user) {
    return (
      <RomanticAuth3DWall
        initialMode={sp.mode === 'signup' ? 'signup' : 'signin'}
        authError={sp.auth_error || null}
      />
    );
  }

  // 2. Female member accounts proceed to their dedicated Member Hub
  if (ctx.user.role === 'member') {
    redirect('/member/dashboard');
  }

  // 3. Ensure email verification if customer registered via external unverified route
  if (ctx.user.role === 'customer' && !ctx.user.emailVerified) {
    redirect(`/verify-email?email=${encodeURIComponent(ctx.user.email)}`);
  }

  // 4. Signed-in Customer Experience: Select Location & Preferences -> Meet a Rose -> 3D Splash -> Paywall
  const locations = getAllLocations();
  const settings = getPlatformSettings();
  const db = getDb();
  const approvedCountRow = db
    .prepare(`SELECT COUNT(*) AS cnt FROM member_profiles WHERE status = 'approved'`)
    .get() as { cnt: number };

  return (
    <CustomerLocationConcierge
      user={ctx.user}
      locations={locations}
      activeMembership={ctx.activeMembership}
      isAdmin={ctx.isAdmin}
      approvedCount={approvedCountRow.cnt}
      dailyPriceNgn={settings.dailyMembershipPriceNgn}
      durationHours={settings.membershipDurationHours}
    />
  );
}
