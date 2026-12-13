import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import {
  ArrowLeft,
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  Globe,
  Heart,
} from '@/components/PremiumIcons';
import { getAuthContext } from '@/lib/auth';
import {
  getApprovedPublicProfileById,
  incrementProfileViews,
  isApprovedRoseMember,
  listApprovedPublicProfiles,
} from '@/lib/db';
import { RoseAvailabilityBadge } from '@/components/RoseAvailabilityBadge';
import { ProfileGalleryAndSafety } from '@/components/ProfileDetailActions';
import { ProfileBookingCard } from '@/components/ProfileBookingCard';
import { AdminRoseConfidentialPanel } from '@/components/AdminRoseConfidentialPanel';
import { MembershipCountdown } from '@/components/MembershipCountdown';
import { PrivacyCaptureShield } from '@/components/PrivacyCaptureShield';

export const dynamic = 'force-dynamic';

export default async function MemberProfileDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const ctx = await getAuthContext();

  if (!ctx.user) {
    redirect(`/login?next=${encodeURIComponent(`/profiles/${id}`)}`);
  }

  let isRosePeerView = false;

  if (ctx.user.role === 'member') {
    if (!isApprovedRoseMember(ctx.user.id)) {
      redirect('/member/dashboard?tab=profile');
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
      redirect('/membership/paywall');
    }
  }

  const profile = getApprovedPublicProfileById(
    id,
    ctx.isAdmin || isRosePeerView ? undefined : ctx.user.id,
    { includeAllAuthorisedForAdmin: ctx.isAdmin }
  );
  if (!profile) {
    notFound();
  }

  // Track real customer profile views for the Rose's Overview dashboard
  if (ctx.user.role === 'customer') {
    incrementProfileViews(profile.id);
  }

  const allProfiles = listApprovedPublicProfiles({
    viewerUserId: ctx.isAdmin || isRosePeerView ? undefined : ctx.user.id,
    preferredLocation: ctx.user.preferredLocation,
    includeAllAuthorisedForAdmin: ctx.isAdmin,
  });
  const currentIdx = allProfiles.findIndex((p) => p.id === profile.id);
  const prevProfile =
    allProfiles.length > 1 && currentIdx >= 0
      ? allProfiles[(currentIdx - 1 + allProfiles.length) % allProfiles.length]
      : null;
  const nextProfile =
    allProfiles.length > 1 && currentIdx >= 0
      ? allProfiles[(currentIdx + 1) % allProfiles.length]
      : null;

  return (
    <PrivacyCaptureShield viewerEmail={ctx.user.email} viewerId={ctx.user.id}>
      <section className="mx-auto max-w-4xl px-3 pb-16 pt-1.5 sm:px-6 sm:pb-12 sm:pt-3">
      <div
        data-reveal="up"
        className="velvet-stage overflow-hidden rounded-3xl px-3.5 py-4 sm:rounded-[32px] sm:px-8 sm:py-8"
      >
        {/* Top Navigation Row inside Velvet Stage: All Roses + Back / Forward Rose Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link href="/discover" className="velvet-pill shrink-0 px-3 py-1.5 text-xs">
            <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
            <span>All Roses</span>
          </Link>

          <div className="flex min-w-0 items-center gap-1.5">
            {prevProfile && nextProfile && (
              <div className="flex items-center gap-1">
                <Link
                  href={`/profiles/${prevProfile.id}`}
                  aria-label={`Previous Rose: ${prevProfile.nickname}`}
                  className="velvet-pill shrink-0 px-2.5 py-1.5 text-xs"
                >
                  <ChevronLeft className="h-3.5 w-3.5 shrink-0" />
                  <span>Back</span>
                </Link>
                <Link
                  href={`/profiles/${nextProfile.id}`}
                  aria-label={`Next Rose: ${nextProfile.nickname}`}
                  className="velvet-pill shrink-0 px-2.5 py-1.5 text-xs"
                >
                  <span>Forward</span>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0" />
                </Link>
              </div>
            )}
            {profile.isVerified && (
              <span className="hidden shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-white/25 bg-black/25 px-2.5 py-1 text-[11px] font-medium text-[#FFE4EC] sm:inline-flex">
                <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-[#F43F6E]" />
                18+ Verified
              </span>
            )}
            {ctx.activeMembership && (
              <div className="hidden md:block">
                <MembershipCountdown expiresAt={ctx.activeMembership.expiresAt} compact />
              </div>
            )}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:mt-6 sm:gap-6 lg:grid-cols-12 lg:gap-7">
          {/* Left / Top Column: Circular Halo + Full Portrait Gallery & Moderation Controls */}
          <div data-reveal="scale" className="min-w-0 lg:col-span-5">
            <ProfileGalleryAndSafety
              profileId={profile.id}
              nickname={profile.nickname}
              primaryPhotoUrl={profile.primaryPhotoUrl}
              galleryPhotos={profile.galleryPhotos}
              initiallyBlocked={profile.isBlockedByViewer}
              isRosePeerView={isRosePeerView}
            />
          </div>

          {/* Right Column: Clean Reference-Style Hairline Sections */}
          <div data-reveal="up" className="min-w-0 lg:col-span-7">
            <div>
              <h1 className="inline-flex items-center gap-2 text-2xl font-semibold tracking-[-0.02em] text-white sm:text-3xl">
                {profile.nickname}, {profile.age}
                <Heart className="h-4 w-4 fill-white text-white" />
              </h1>
              <p className="mt-1 text-xs font-medium uppercase tracking-[0.08em] text-[#FFD4E0]/80">
                {profile.lga}, {profile.state} •{' '}
                {profile.status === 'approved'
                  ? 'Verified Member'
                  : `Admin View (${profile.status.replace(/_/g, ' ')})`}
              </p>
            </div>

            {ctx.isAdmin && profile.adminConfidential ? (
              <AdminRoseConfidentialPanel
                profile={profile}
                confidential={profile.adminConfidential}
              />
            ) : isRosePeerView ? (
              <div className="mt-4 rounded-2xl border border-[#FF85A2]/35 bg-black/30 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-[#FF85A2]/50 bg-[#E11D48]/30 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-[#FFE4EC]">
                      Rose Peer View Only
                    </span>
                    <RoseAvailabilityBadge
                      availabilityStatus={profile.availabilityStatus}
                      bookedHours={profile.bookedHours}
                      bookedAt={profile.bookedAt}
                      bookedUntil={profile.bookedUntil}
                    />
                  </div>
                  <Link
                    href="/member/dashboard"
                    className="btn-outline-rose px-3 py-1 text-[11px] font-semibold"
                  >
                    My Profile
                  </Link>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2 text-xs text-[#FFE4EC]">
                  <span className="rounded-full border border-white/15 bg-black/35 px-3 py-1 font-semibold">
                    Short Time: ₦{profile.shortTimePriceNgn.toLocaleString()}
                  </span>
                  <span className="rounded-full border border-white/15 bg-black/35 px-3 py-1 font-semibold">
                    Overnight: ₦{profile.overnightPriceNgn.toLocaleString()}
                  </span>
                </div>
                <p className="mt-2 text-[11px] text-[#FFD4E0]/80">
                  Approved Roses can view all available Roses on MY ROSE, while direct contact and booking between Roses are disabled.
                </p>
              </div>
            ) : (
              <ProfileBookingCard profile={profile} viewerEmail={ctx.user.email} />
            )}

            <div className="mt-5 space-y-4 border-t hairline-rose pt-5">
              <div>
                <p className="text-[11px] font-semibold text-white/90">
                  Location • Age • Status
                </p>
                <p className="mt-0.5 text-xs text-[#FFD4E0]/85">
                  {profile.generalLocation} • {profile.age} Years Old •{' '}
                  {profile.status === 'approved'
                    ? 'Identity Verified'
                    : profile.status.replace(/_/g, ' ')}
                </p>
              </div>

              <div>
                <p className="text-[11px] font-semibold text-white/90">Introduction</p>
                <p className="mt-0.5 text-xs leading-relaxed text-[#FFE4EC]/85">
                  {profile.shortBio || 'Not entered by Rose yet.'}
                </p>
              </div>

              <div>
                <p className="text-[11px] font-semibold text-white/90">About Me</p>
                <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-[#FFD4E0]/78">
                  {profile.aboutMe || 'Not entered by Rose yet.'}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 border-t hairline-rose pt-4 sm:grid-cols-2">
                <div>
                  <p className="text-[11px] font-semibold text-white/90">Personality</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#FFD4E0]/78">
                    {profile.personality || 'Not entered yet.'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-white/90">Companionship Style</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#FFD4E0]/78">
                    {profile.connectionPreference || 'Not entered yet.'}
                  </p>
                </div>
              </div>

              <div className="border-t hairline-rose pt-4">
                <p className="text-[11px] font-semibold text-white/90">Interests &amp; Leisure</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {[...profile.interests, ...profile.hobbies].length > 0 ? (
                    [...profile.interests, ...profile.hobbies].map((item) => (
                      <span key={item} className="velvet-pill px-3 py-1 text-[11px]">
                        {item}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-[#FFD4E0]/65">
                      No interests selected yet.
                    </span>
                  )}
                </div>
              </div>

              {profile.languages.length > 0 && (
                <div className="flex items-center gap-2 text-xs text-[#FFD4E0]/80">
                  <Globe className="h-3.5 w-3.5 text-[#F43F6E]" />
                  <span>
                    <strong className="font-semibold text-white">Languages:</strong>{' '}
                    {profile.languages.join(', ')}
                  </span>
                </div>
              )}
            </div>

            {/* Bottom Back / Forward Rose Navigation */}
            {prevProfile && nextProfile && (
              <div className="mt-5 grid grid-cols-2 gap-2 border-t hairline-rose pt-4">
                <Link
                  href={`/profiles/${prevProfile.id}`}
                  className="velvet-pill min-w-0 w-full px-3 py-2 text-xs"
                >
                  <ChevronLeft className="h-4 w-4 shrink-0" />
                  <span className="truncate">Back: {prevProfile.nickname}</span>
                </Link>
                <Link
                  href={`/profiles/${nextProfile.id}`}
                  className="btn-burgundy min-w-0 w-full whitespace-nowrap px-3 py-2 text-xs"
                >
                  <span className="truncate">Next: {nextProfile.nickname}</span>
                  <ChevronRight className="h-4 w-4 shrink-0" />
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
      </section>
    </PrivacyCaptureShield>
  );
}
