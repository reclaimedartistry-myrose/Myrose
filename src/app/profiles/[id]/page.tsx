import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import {
  ArrowLeft,
  BadgeCheck,
  Globe,
  Heart,
  MapPin,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { getAuthContext } from '@/lib/auth';
import { getApprovedPublicProfileById } from '@/lib/db';
import { ProfileGalleryAndSafety } from '@/components/ProfileDetailActions';
import { MembershipCountdown } from '@/components/MembershipCountdown';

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

  if (!ctx.isAdmin) {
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

  const profile = getApprovedPublicProfileById(id, ctx.user.id);
  if (!profile) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          href="/discover"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-burgundy-700 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Discovery
        </Link>

        {ctx.activeMembership && (
          <MembershipCountdown expiresAt={ctx.activeMembership.expiresAt} compact />
        )}
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-12">
        {/* Left Column: Gallery & Safety */}
        <div className="lg:col-span-5">
          <ProfileGalleryAndSafety
            profileId={profile.id}
            nickname={profile.nickname}
            primaryPhotoUrl={profile.primaryPhotoUrl}
            galleryPhotos={profile.galleryPhotos}
            initiallyBlocked={profile.isBlockedByViewer}
          />
        </div>

        {/* Right Column: Approved Public Biography & Preferences */}
        <div className="space-y-6 lg:col-span-7">
          <div className="card-rose p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="font-serif text-4xl font-bold text-charcoal sm:text-5xl">
                  {profile.nickname}, <span className="tabular-nums">{profile.age}</span>
                </h1>
                <p className="mt-1.5 inline-flex items-center gap-1.5 text-sm font-semibold text-burgundy-700">
                  <MapPin className="h-4 w-4" />
                  {profile.lga} • {profile.state} State
                </p>
              </div>

              {profile.isVerified && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-burgundy-200 bg-burgundy-50 px-3.5 py-1.5 text-xs font-semibold text-burgundy-700">
                  <BadgeCheck className="h-4 w-4" />
                  Identity &amp; Age Verified
                </span>
              )}
            </div>

            <p className="mt-5 rounded-2xl bg-warmwhite-subtle p-4 text-sm italic leading-relaxed text-charcoal">
              &ldquo;{profile.shortBio}&rdquo;
            </p>

            <div className="mt-6">
              <h2 className="font-serif text-2xl font-bold text-charcoal">About Me</h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-charcoal-secondary">
                {profile.aboutMe}
              </p>
            </div>

            <div className="mt-6 grid gap-4 border-t border-[#EFE4E6] pt-6 sm:grid-cols-2">
              <div>
                <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-burgundy-700">
                  <Sparkles className="h-3.5 w-3.5" />
                  Personality
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-charcoal-secondary">
                  {profile.personality}
                </p>
              </div>

              <div>
                <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-burgundy-700">
                  <Heart className="h-3.5 w-3.5" />
                  Dating &amp; Companionship Preference
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-charcoal-secondary">
                  {profile.connectionPreference}
                </p>
              </div>
            </div>

            <div className="mt-6 border-t border-[#EFE4E6] pt-6">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                Interests
              </h3>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {profile.interests.map((item) => (
                  <span
                    key={item}
                    className="rounded-full border border-burgundy-200 bg-burgundy-50/70 px-3.5 py-1 text-xs font-medium text-burgundy-700"
                  >
                    {item}
                  </span>
                ))}
              </div>
            </div>

            {profile.hobbies.length > 0 && (
              <div className="mt-5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                  Hobbies &amp; Leisure
                </h3>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {profile.hobbies.map((item) => (
                    <span
                      key={item}
                      className="rounded-full bg-warmwhite-subtle px-3.5 py-1 text-xs font-medium text-charcoal-secondary"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {profile.languages.length > 0 && (
              <div className="mt-5 flex items-center gap-2 text-xs text-charcoal-secondary">
                <Globe className="h-4 w-4 text-burgundy-700" />
                <strong>Languages Spoken:</strong> {profile.languages.join(', ')}
              </div>
            )}
          </div>

          {/* Privacy & Respectful Companionship Notice */}
          <div className="rounded-2xl border border-[#EFE4E6] bg-white p-5 text-xs leading-relaxed text-charcoal-secondary">
            <div className="flex items-center gap-2 font-semibold text-charcoal">
              <ShieldCheck className="h-4 w-4 text-burgundy-700" />
              Member Privacy &amp; Dignity Standard
            </div>
            <p className="mt-1.5">
              For member safety, MY ROSE displays only information explicitly consented for public
              discovery. Residential addresses, private telephone numbers, and identity records are
              never exposed. All interactions on MY ROSE focus strictly on respectful adult dating,
              social discovery, and consensual companionship.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
