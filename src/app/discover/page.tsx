import { redirect } from 'next/navigation';
import { getAuthContext } from '@/lib/auth';
import { getAllLocations, listApprovedPublicProfiles } from '@/lib/db';
import { DiscoveryBrowser } from '@/components/DiscoveryBrowser';

export default async function DiscoverPage({
  searchParams,
}: {
  searchParams: Promise<{ location?: string }>;
}) {
  const sp = await searchParams;
  const ctx = await getAuthContext();

  if (!ctx.user) {
    const nextUrl = sp.location
      ? `/discover?location=${encodeURIComponent(sp.location)}`
      : '/discover';
    redirect(`/login?next=${encodeURIComponent(nextUrl)}`);
  }

  if (ctx.user.role === 'member') {
    redirect('/member/dashboard');
  }

  if (!ctx.isAdmin) {
    if (!ctx.user.emailVerified) {
      redirect('/verify-email');
    }
    if (!ctx.user.ageVerified) {
      redirect('/account');
    }
    if (!ctx.activeMembership) {
      const paywallUrl = sp.location
        ? `/membership/paywall?location=${encodeURIComponent(sp.location)}`
        : '/membership/paywall';
      redirect(paywallUrl);
    }
  }

  const profiles = listApprovedPublicProfiles({
    viewerUserId: ctx.user.id,
    preferredLocation: ctx.user.preferredLocation,
  });
  const locations = getAllLocations();

  // Extract clean town if passed like "Uyo, Akwa Ibom"
  let initialLoc = 'all';
  if (sp.location) {
    initialLoc = sp.location.split(',')[0].trim();
  }

  return (
    <DiscoveryBrowser
      initialProfiles={profiles}
      locations={locations}
      initialLocationFilter={initialLoc}
      activeMembership={ctx.activeMembership}
      isAdminPreview={ctx.isAdmin}
    />
  );
}
