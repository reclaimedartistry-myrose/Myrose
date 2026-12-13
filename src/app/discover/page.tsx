import { redirect } from 'next/navigation';
import { getAuthContext } from '@/lib/auth';
import {
  getAllLocations,
  isApprovedRoseMember,
  listApprovedPublicProfiles,
} from '@/lib/db';
import { DiscoveryBrowser } from '@/components/DiscoveryBrowser';
import { PrivacyCaptureShield } from '@/components/PrivacyCaptureShield';

export const dynamic = 'force-dynamic';

export default async function DiscoverPage({
  searchParams,
}: {
  searchParams: Promise<{ location?: string; saved?: string }>;
}) {
  const sp = await searchParams;
  const ctx = await getAuthContext();

  if (!ctx.user) {
    const nextUrl = sp.location
      ? `/discover?location=${encodeURIComponent(sp.location)}`
      : '/discover';
    redirect(`/login?next=${encodeURIComponent(nextUrl)}`);
  }

  let isRosePeerView = false;

  if (ctx.user.role === 'member') {
    if (!isApprovedRoseMember(ctx.user.id)) {
      redirect('/member/dashboard');
    }
    isRosePeerView = true;
  } else if (!ctx.isAdmin) {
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
    viewerUserId: ctx.isAdmin || isRosePeerView ? undefined : ctx.user.id,
    preferredLocation: ctx.user.preferredLocation,
    includeAllAuthorisedForAdmin: ctx.isAdmin,
  });
  const locations = getAllLocations();

  let initialLoc = 'all';
  if (sp.location) {
    initialLoc = sp.location.split(',')[0].trim();
  }

  return (
    <PrivacyCaptureShield viewerEmail={ctx.user.email} viewerId={ctx.user.id}>
      <DiscoveryBrowser
        initialProfiles={profiles}
        locations={locations}
        initialLocationFilter={initialLoc}
        initialSavedOnly={sp.saved === '1'}
        activeMembership={ctx.activeMembership}
        isAdminPreview={ctx.isAdmin}
        isRosePeerView={isRosePeerView}
        viewerEmail={ctx.user.email}
        viewerId={ctx.user.id}
      />
    </PrivacyCaptureShield>
  );
}
