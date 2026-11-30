'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  BadgeCheck,
  Heart,
  LayoutGrid,
  List,
  MapPin,
  RotateCcw,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { MembershipCountdown } from '@/components/MembershipCountdown';
import type { ActiveMembershipInfo, LocationItem, PublicMemberProfile } from '@/lib/types';

interface DiscoveryBrowserProps {
  initialProfiles: PublicMemberProfile[];
  locations: LocationItem[];
  initialLocationFilter: string;
  activeMembership: ActiveMembershipInfo | null;
  isAdminPreview: boolean;
}

export function DiscoveryBrowser({
  initialProfiles,
  locations,
  initialLocationFilter,
  activeMembership,
  isAdminPreview,
}: DiscoveryBrowserProps) {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [locationFilter, setLocationFilter] = useState(initialLocationFilter || 'all');
  const [minAge, setMinAge] = useState<number>(18);
  const [maxAge, setMaxAge] = useState<number>(55);
  const [interestFilter, setInterestFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'recent' | 'location' | 'age_asc' | 'age_desc'>('recent');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  // Collect distinct interests from approved profiles
  const allInterests = useMemo(() => {
    const set = new Set<string>();
    initialProfiles.forEach((p) => p.interests.forEach((i) => set.add(i)));
    return Array.from(set).sort();
  }, [initialProfiles]);

  const filteredProfiles = useMemo(() => {
    const list = initialProfiles.filter((p) => {
      if (search.trim() && !p.nickname.toLowerCase().includes(search.trim().toLowerCase())) {
        return false;
      }
      if (locationFilter !== 'all') {
        const term = locationFilter.toLowerCase();
        if (term === 'akwa ibom') {
          if (p.state.toLowerCase() !== 'akwa ibom') return false;
        } else {
          const match =
            p.generalLocation.toLowerCase().includes(term) ||
            p.lga.toLowerCase().includes(term) ||
            p.state.toLowerCase().includes(term);
          if (!match) return false;
        }
      }
      if (p.age < minAge || p.age > maxAge) {
        return false;
      }
      if (
        interestFilter !== 'all' &&
        !p.interests.some((i) => i.toLowerCase() === interestFilter.toLowerCase())
      ) {
        return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === 'recent') {
      sorted.sort(
        (a, b) =>
          new Date(b.approvedAt || 0).getTime() - new Date(a.approvedAt || 0).getTime()
      );
    } else if (sortBy === 'age_asc') {
      sorted.sort((a, b) => a.age - b.age);
    } else if (sortBy === 'age_desc') {
      sorted.sort((a, b) => b.age - a.age);
    } else if (sortBy === 'location') {
      sorted.sort((a, b) => {
        const aAkwa = a.state.toLowerCase() === 'akwa ibom' ? 0 : 1;
        const bAkwa = b.state.toLowerCase() === 'akwa ibom' ? 0 : 1;
        return aAkwa - bAkwa;
      });
    }

    return sorted;
  }, [initialProfiles, search, locationFilter, minAge, maxAge, interestFilter, sortBy]);

  const resetFilters = () => {
    setSearch('');
    setLocationFilter('all');
    setMinAge(18);
    setMaxAge(55);
    setInterestFilter('all');
    setSortBy('recent');
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      {/* Header & Countdown Bar */}
      <div className="flex flex-col justify-between gap-4 rounded-3xl border border-[#EFE4E6] bg-white p-6 shadow-rose sm:flex-row sm:items-center">
        <div>
          <span className="text-xs font-semibold uppercase tracking-widest text-burgundy-700">
            {isAdminPreview ? 'Administrator Preview Mode' : 'Verified Member Discovery'}
          </span>
          <h1 className="mt-1 font-serif text-3xl font-bold text-charcoal sm:text-4xl">
            Discover Your Rose
          </h1>
          <p className="mt-1 text-sm text-charcoal-secondary">
            Showing {filteredProfiles.length} approved{' '}
            {filteredProfiles.length === 1 ? 'profile' : 'profiles'} across Akwa Ibom &amp; Nigeria.
          </p>
        </div>

        {activeMembership && (
          <div className="flex flex-wrap items-center gap-3">
            <MembershipCountdown
              expiresAt={activeMembership.expiresAt}
              onExpired={() => router.push('/membership/paywall')}
            />
            <Link href="/membership/paywall" className="btn-outline-rose text-xs">
              Extend Pass
            </Link>
          </div>
        )}
      </div>

      {/* Filter & View Controls */}
      <div className="card-rose mt-6 p-5">
        <div className="grid gap-3 md:grid-cols-12">
          {/* Nickname Search */}
          <div className="relative md:col-span-4">
            <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-charcoal-muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by nickname..."
              className="input-rose pl-10"
            />
          </div>

          {/* Location Filter */}
          <div className="md:col-span-3">
            <select
              aria-label="Filter by location"
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              className="input-rose"
            >
              <option value="all">All Locations</option>
              <option value="Akwa Ibom">All Akwa Ibom State</option>
              <optgroup label="Akwa Ibom Towns">
                {locations
                  .filter((l) => l.isAkwaIbom)
                  .map((l) => (
                    <option key={l.id} value={l.town}>
                      {l.town}
                    </option>
                  ))}
              </optgroup>
              <optgroup label="Other Nigerian Cities">
                {locations
                  .filter((l) => !l.isAkwaIbom)
                  .map((l) => (
                    <option key={l.id} value={l.town}>
                      {l.displayLabel}
                    </option>
                  ))}
              </optgroup>
            </select>
          </div>

          {/* Interest Filter */}
          <div className="md:col-span-2">
            <select
              aria-label="Filter by interest"
              value={interestFilter}
              onChange={(e) => setInterestFilter(e.target.value)}
              className="input-rose"
            >
              <option value="all">All Interests</option>
              {allInterests.map((interest) => (
                <option key={interest} value={interest}>
                  {interest}
                </option>
              ))}
            </select>
          </div>

          {/* Sort By */}
          <div className="md:col-span-3">
            <select
              aria-label="Sort profiles"
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as 'recent' | 'location' | 'age_asc' | 'age_desc')
              }
              className="input-rose"
            >
              <option value="recent">Sort: Recently Approved</option>
              <option value="location">Sort: Akwa Ibom Priority</option>
              <option value="age_asc">Sort: Age (Youngest First)</option>
              <option value="age_desc">Sort: Age (Mature First)</option>
            </select>
          </div>
        </div>

        {/* Bottom row: Age range + Grid/List toggle */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-[#EFE4E6] pt-4">
          <div className="flex flex-wrap items-center gap-3 text-xs text-charcoal-secondary">
            <span className="inline-flex items-center gap-1.5 font-semibold text-charcoal">
              <SlidersHorizontal className="h-3.5 w-3.5 text-burgundy-700" />
              Age Range:
            </span>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={18}
                max={maxAge}
                value={minAge}
                onChange={(e) => setMinAge(Math.max(18, Number(e.target.value) || 18))}
                aria-label="Minimum age"
                className="w-16 rounded-lg border border-[#E5D7DA] px-2.5 py-1.5 text-center text-xs font-semibold tabular-nums text-charcoal"
              />
              <span>to</span>
              <input
                type="number"
                min={minAge}
                max={80}
                value={maxAge}
                onChange={(e) => setMaxAge(Math.max(minAge, Number(e.target.value) || 55))}
                aria-label="Maximum age"
                className="w-16 rounded-lg border border-[#E5D7DA] px-2.5 py-1.5 text-center text-xs font-semibold tabular-nums text-charcoal"
              />
            </div>

            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium text-burgundy-700 hover:bg-burgundy-50"
            >
              <RotateCcw className="h-3 w-3" />
              Reset Filters
            </button>
          </div>

          <div className="inline-flex rounded-xl border border-[#E5D7DA] bg-warmwhite p-1">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                viewMode === 'grid'
                  ? 'bg-burgundy-700 text-white shadow-sm'
                  : 'text-charcoal-secondary hover:text-charcoal'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Grid
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                viewMode === 'list'
                  ? 'bg-burgundy-700 text-white shadow-sm'
                  : 'text-charcoal-secondary hover:text-charcoal'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              List
            </button>
          </div>
        </div>
      </div>

      {/* Results */}
      {filteredProfiles.length === 0 ? (
        <div className="card-rose mt-8 p-12 text-center">
          <p className="font-serif text-2xl font-bold text-charcoal">
            No profiles match your current filters
          </p>
          <p className="mt-2 text-sm text-charcoal-secondary">
            Try widening your location or age filters to explore all approved women across Akwa
            Ibom State.
          </p>
          <button type="button" onClick={resetFilters} className="btn-burgundy mt-5">
            Show All Approved Profiles
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredProfiles.map((profile) => (
            <article
              key={profile.id}
              className="group flex flex-col overflow-hidden rounded-3xl border border-[#EFE4E6] bg-white shadow-rose transition-shadow duration-200 hover:shadow-rose-lg"
            >
              <Link
                href={`/profiles/${profile.id}`}
                className="relative aspect-[4/5] overflow-hidden bg-warmwhite-subtle"
              >
                <img
                  src={profile.primaryPhotoUrl}
                  alt={`${profile.nickname}, ${profile.age} in ${profile.generalLocation}`}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
                {profile.isVerified && (
                  <span className="absolute right-3.5 top-3.5 inline-flex items-center gap-1 rounded-full bg-white/90 px-3 py-1 text-[11px] font-semibold text-burgundy-700 shadow-sm backdrop-blur-sm">
                    <BadgeCheck className="h-3.5 w-3.5 text-burgundy-700" />
                    Verified Rose
                  </span>
                )}
              </Link>

              <div className="flex flex-1 flex-col p-5">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="font-serif text-2xl font-bold text-charcoal">
                    {profile.nickname}, <span className="tabular-nums">{profile.age}</span>
                  </h2>
                </div>

                <p className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-burgundy-700">
                  <MapPin className="h-3.5 w-3.5" />
                  {profile.generalLocation}
                </p>

                <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-charcoal-secondary">
                  {profile.shortBio}
                </p>

                {profile.connectionPreference && (
                  <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-charcoal">
                    <Heart className="h-3.5 w-3.5 text-dustyrose" />
                    {profile.connectionPreference}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {profile.interests.slice(0, 3).map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-warmwhite-subtle px-2.5 py-1 text-[11px] font-medium text-charcoal-secondary"
                    >
                      {tag}
                    </span>
                  ))}
                </div>

                <div className="mt-5 pt-2">
                  <Link
                    href={`/profiles/${profile.id}`}
                    className="btn-burgundy w-full py-2.5 text-xs"
                  >
                    View Full Profile
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="mt-8 space-y-4">
          {filteredProfiles.map((profile) => (
            <article
              key={profile.id}
              className="card-rose flex flex-col overflow-hidden sm:flex-row"
            >
              <Link
                href={`/profiles/${profile.id}`}
                className="aspect-[4/3] w-full shrink-0 overflow-hidden bg-warmwhite-subtle sm:aspect-[4/5] sm:w-56"
              >
                <img
                  src={profile.primaryPhotoUrl}
                  alt={profile.nickname}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              </Link>

              <div className="flex flex-1 flex-col justify-between p-6">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-serif text-2xl font-bold text-charcoal">
                      {profile.nickname}, <span className="tabular-nums">{profile.age}</span>
                    </h2>
                    {profile.isVerified && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-burgundy-50 px-3 py-1 text-xs font-semibold text-burgundy-700">
                        <BadgeCheck className="h-3.5 w-3.5" />
                        Verified Member
                      </span>
                    )}
                  </div>

                  <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-burgundy-700">
                    <MapPin className="h-3.5 w-3.5" />
                    {profile.generalLocation}
                  </p>

                  <p className="mt-3 text-sm leading-relaxed text-charcoal-secondary">
                    {profile.shortBio}
                  </p>

                  <p className="mt-2.5 text-xs text-charcoal">
                    <strong>Seeking:</strong> {profile.connectionPreference}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {profile.interests.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full bg-warmwhite-subtle px-3 py-1 text-xs font-medium text-charcoal-secondary"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-5 flex justify-end">
                  <Link href={`/profiles/${profile.id}`} className="btn-burgundy text-xs">
                    Profile Details
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
