'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Check,
  ChevronDown,
  CreditCard,
  Link2,
  List as ListIcon,
  MoreHorizontal,
  Radio,
  RotateCcw,
  Search,
  X,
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

  // View modes matching Reference Screen 2 ("card") & Reference Screen 3 ("list")
  const [viewMode, setViewMode] = useState<'card' | 'list'>('card');
  const [radarOpen, setRadarOpen] = useState(false);
  const [activeCardIndex, setActiveCardIndex] = useState(0);
  const [rememberedIds, setRememberedIds] = useState<string[]>([]);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('myrose_remembered') || '[]') as string[];
      if (Array.isArray(saved)) setRememberedIds(saved);
    } catch {}
  }, []);

  const toggleRemember = (id: string) => {
    setRememberedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem('myrose_remembered', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const allInterests = useMemo(() => {
    const set = new Set<string>();
    initialProfiles.forEach((p) => p.interests.forEach((i) => set.add(i)));
    return Array.from(set).sort();
  }, [initialProfiles]);

  const filteredProfiles = useMemo(() => {
    const list = initialProfiles.filter((p) => {
      if (dismissedIds.includes(p.id)) return false;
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
      if (p.age < minAge || p.age > maxAge) return false;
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
      sorted.sort((a, b) => a.generalLocation.localeCompare(b.generalLocation));
    }
    return sorted;
  }, [initialProfiles, dismissedIds, search, locationFilter, minAge, maxAge, interestFilter, sortBy]);

  const safeIndex =
    filteredProfiles.length > 0 ? activeCardIndex % filteredProfiles.length : 0;
  const spotlightProfile = filteredProfiles[safeIndex] || null;

  const handleClearAll = () => {
    setSearch('');
    setLocationFilter('all');
    setMinAge(18);
    setMaxAge(55);
    setInterestFilter('all');
    setDismissedIds([]);
    setActiveCardIndex(0);
  };

  const handleDismissCurrent = (id: string) => {
    setDismissedIds((prev) => [...prev, id]);
    setActiveCardIndex(0);
  };

  const handleRewind = () => {
    if (dismissedIds.length > 0) {
      setDismissedIds((prev) => prev.slice(0, -1));
    } else if (filteredProfiles.length > 1) {
      setActiveCardIndex((prev) => (prev - 1 + filteredProfiles.length) % filteredProfiles.length);
    }
  };

  const akwaIbomLocs = locations.filter((l) => l.isAkwaIbom);
  const otherLocs = locations.filter((l) => !l.isAkwaIbom);

  return (
    <section className="mx-auto max-w-4xl px-3 pb-8 pt-2 sm:px-6">
      <div className="velvet-stage rounded-[32px] px-5 py-6 sm:px-8 sm:py-8">
        {/* Top Mode & Active Pass Strip (matches Reference Screens 2 & 3) */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-white/90">
              PROFILE MODE
            </p>
            <div className="mt-0.5 flex items-center gap-1 text-xs font-medium uppercase tracking-[0.06em] text-[#FFD4E0]">
              <span>
                {locationFilter === 'all' ? 'ROMANCE • ALL CITIES' : `ROMANCE • ${locationFilter}`}
              </span>
              <ChevronDown className="h-3.5 w-3.5" />
            </div>
          </div>

          <div className="flex items-center gap-3">
            {activeMembership ? (
              <MembershipCountdown
                expiresAt={activeMembership.expiresAt}
                compact
                onExpired={() => router.push('/membership/paywall')}
              />
            ) : (
              isAdminPreview && (
                <span className="rounded-full border border-white/25 bg-black/30 px-3 py-1 text-[11px] font-semibold text-[#FDA4BA]">
                  Admin Preview
                </span>
              )
            )}

            <div className="hidden items-center gap-2 sm:flex">
              <div className="text-right leading-tight">
                <span className="block text-[10px] font-semibold uppercase text-white/90">
                  DISCOVERY
                </span>
                <span className="block text-[10px] font-medium text-[#FFD4E0]/80">ON</span>
              </div>
              <div className="flex h-7 w-12 items-center justify-end rounded-full border border-white/25 bg-[#5A0B21]/80 p-0.5">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-[9px] font-bold text-[#9E0E35] shadow">
                  ||
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Exact 3-Pill Control Bar from Reference Screens 2 & 3: Clear | Radar | Card / List */}
        <div className="mt-5 grid grid-cols-3 gap-2.5 sm:mx-auto sm:max-w-lg">
          <button type="button" onClick={handleClearAll} className="velvet-pill">
            <X className="h-3.5 w-3.5" />
            <span>Clear</span>
          </button>

          <button
            type="button"
            onClick={() => setRadarOpen((v) => !v)}
            className={radarOpen || locationFilter !== 'all' ? 'velvet-pill-active rounded-full px-4 py-2 text-xs font-medium inline-flex items-center justify-center gap-1.5' : 'velvet-pill'}
          >
            <Radio className="h-3.5 w-3.5" />
            <span className="truncate">
              {locationFilter === 'all' ? 'Radar' : locationFilter}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode((m) => (m === 'card' ? 'list' : 'card'))}
            className="velvet-pill-active inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
          >
            {viewMode === 'card' ? (
              <>
                <CreditCard className="h-3.5 w-3.5" />
                <span>Card</span>
              </>
            ) : (
              <>
                <ListIcon className="h-3.5 w-3.5" />
                <span>List</span>
              </>
            )}
            <ChevronDown className="h-3 w-3 opacity-85" />
          </button>
        </div>

        {/* Expandable Radar & Filter Panel */}
        {radarOpen && (
          <div className="mt-4 rounded-2xl border border-white/18 bg-black/30 p-4 backdrop-blur-md">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#E2BEC8]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search nickname..."
                  className="input-rose py-2 pl-9 text-xs"
                />
              </div>

              <select
                value={locationFilter}
                onChange={(e) => {
                  setLocationFilter(e.target.value);
                  setActiveCardIndex(0);
                }}
                aria-label="Filter by city"
                className="input-rose py-2 text-xs"
              >
                <option value="all">All Cities ({initialProfiles.length})</option>
                <option value="Akwa Ibom">All Akwa Ibom State</option>
                <optgroup label="Akwa Ibom Towns">
                  {akwaIbomLocs.map((l) => (
                    <option key={l.id} value={l.town}>
                      {l.town}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Other Nigerian Cities">
                  {otherLocs.map((l) => (
                    <option key={l.id} value={l.town}>
                      {l.town}, {l.state}
                    </option>
                  ))}
                </optgroup>
              </select>

              <select
                value={interestFilter}
                onChange={(e) => setInterestFilter(e.target.value)}
                aria-label="Filter by interest"
                className="input-rose py-2 text-xs"
              >
                <option value="all">All Interests</option>
                {allInterests.map((interest) => (
                  <option key={interest} value={interest}>
                    {interest}
                  </option>
                ))}
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                aria-label="Sort profiles"
                className="input-rose py-2 text-xs"
              >
                <option value="recent">Recently Approved</option>
                <option value="location">Nearest City</option>
                <option value="age_asc">Age: Youngest First</option>
                <option value="age_desc">Age: Mature First</option>
              </select>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#FFD4E0]/80">
              <div className="flex items-center gap-2">
                <span>Age Range:</span>
                <input
                  type="number"
                  min={18}
                  max={70}
                  value={minAge}
                  onChange={(e) => setMinAge(Math.max(18, Number(e.target.value) || 18))}
                  className="w-14 rounded-lg border border-white/20 bg-black/35 px-2 py-1 text-center text-xs text-white"
                />
                <span>to</span>
                <input
                  type="number"
                  min={18}
                  max={80}
                  value={maxAge}
                  onChange={(e) => setMaxAge(Math.max(minAge, Number(e.target.value) || 55))}
                  className="w-14 rounded-lg border border-white/20 bg-black/35 px-2 py-1 text-center text-xs text-white"
                />
              </div>
              <span>
                Showing <strong className="text-white">{filteredProfiles.length}</strong> verified
                Roses • <strong className="text-white">{rememberedIds.length}</strong> remembered
              </span>
            </div>
          </div>
        )}

        {/* Micro-caption line matching Reference Screens 2 & 3 */}
        <p className="mt-4 text-center text-[11px] text-[#FFE4EC]/72">
          Tap <strong className="font-semibold text-white">✕</strong> to skip • Tap{' '}
          <strong className="font-semibold text-white">✓</strong> to remember •{' '}
          {filteredProfiles.length} verified {filteredProfiles.length === 1 ? 'Rose' : 'Roses'}
        </p>

        {/* Empty State */}
        {filteredProfiles.length === 0 && (
          <div className="mx-auto mt-8 max-w-md rounded-3xl border border-white/15 bg-black/25 p-8 text-center">
            <p className="text-base font-semibold text-white">No Profiles Match Current Radar</p>
            <p className="mt-1.5 text-xs text-[#E2BEC8]">
              Clear your location or interest filter to view all verified MY ROSE members.
            </p>
            <button type="button" onClick={handleClearAll} className="btn-burgundy mt-5">
              Reset Radar Filters
            </button>
          </div>
        )}

        {/* ==================== VIEW MODE 1: CARD VIEW (Reference Screen 2) ==================== */}
        {viewMode === 'card' && spotlightProfile && (
          <div className="mt-16">
            {/* Spotlight Overlapping Circular Portrait Card */}
            <div className="relative mx-auto max-w-sm">
              {/* Background stacked deck illusion */}
              {filteredProfiles.length > 1 && (
                <div
                  aria-hidden="true"
                  className="absolute -inset-x-2 top-3 -bottom-2 rounded-[28px] border border-white/10 bg-[#5C0C23]/45"
                />
              )}

              <div className="velvet-card relative rounded-[28px] px-6 pb-5 pt-20 text-center">
                {/* Overlapping Circular Portrait */}
                <Link
                  href={`/profiles/${spotlightProfile.id}`}
                  className="group absolute -top-14 left-1/2 -translate-x-1/2"
                >
                  <div className="h-32 w-32 overflow-hidden rounded-full border-[3px] border-[#F43F6E]/70 bg-[#2A0510] p-1 shadow-[0_14px_34px_rgba(0,0,0,0.65)] transition-transform duration-200 group-hover:scale-105">
                    <img
                      src={spotlightProfile.primaryPhotoUrl}
                      alt={spotlightProfile.nickname}
                      className="h-full w-full rounded-full object-cover"
                    />
                  </div>
                </Link>

                <h2 className="mt-2 text-xl font-semibold tracking-[-0.02em] text-white">
                  {spotlightProfile.nickname}, {spotlightProfile.age}
                </h2>
                <p className="mt-1 text-[10px] font-medium uppercase tracking-[0.09em] text-[#FFD4E0]/78">
                  {spotlightProfile.generalLocation} • {spotlightProfile.age} YRS • VERIFIED
                </p>
                <p className="mx-auto mt-2.5 line-clamp-2 max-w-xs text-xs leading-relaxed text-[#FFE4EC]/80">
                  {spotlightProfile.shortBio}
                </p>

                <div className="mt-4">
                  <Link
                    href={`/profiles/${spotlightProfile.id}`}
                    className="btn-burgundy px-6 py-2 text-[11px] font-semibold uppercase tracking-[0.1em]"
                  >
                    VIEW PROFILE
                  </Link>
                </div>

                {/* Bottom Action Strip inside Card (matches Reference Screen 2: Rewind, Skip, Remember, Open) */}
                <div className="mt-5 flex items-center justify-center gap-3.5 border-t hairline-rose pt-4">
                  <button
                    type="button"
                    onClick={handleRewind}
                    title="Previous / Undo"
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-white/22 bg-black/20 text-[#FFE4EC] transition hover:border-white/50 hover:bg-black/35"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDismissCurrent(spotlightProfile.id)}
                    title="Skip for now"
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-white/22 bg-black/20 text-[#FFE4EC] transition hover:border-rose-300 hover:bg-rose-950/60"
                  >
                    <X className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      toggleRemember(spotlightProfile.id);
                      if (filteredProfiles.length > 1) {
                        setActiveCardIndex((i) => (i + 1) % filteredProfiles.length);
                      }
                    }}
                    title="Remember Rose"
                    className={`flex h-10 w-10 items-center justify-center rounded-full border transition ${
                      rememberedIds.includes(spotlightProfile.id)
                        ? 'border-white/60 bg-[#E11D48] text-white'
                        : 'border-white/22 bg-black/20 text-[#FFE4EC] hover:border-white/50 hover:bg-black/35'
                    }`}
                  >
                    <Check className="h-4 w-4" />
                  </button>

                  <Link
                    href={`/profiles/${spotlightProfile.id}`}
                    title="Open full profile"
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-white/22 bg-black/20 text-[#FFE4EC] transition hover:border-white/50 hover:bg-black/35"
                  >
                    <Link2 className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </div>

            {/* Secondary Quick-Select Strip for All Verified Profiles */}
            {filteredProfiles.length > 1 && (
              <div className="mt-8 border-t hairline-rose pt-6">
                <div className="mb-3 flex items-center justify-between text-xs">
                  <span className="font-semibold text-white/90">All Verified Roses</span>
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    className="text-[11px] font-medium text-[#FDA4BA] hover:text-white"
                  >
                    Switch to List View →
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredProfiles.map((p, idx) => {
                    const isCurrent = p.id === spotlightProfile.id;
                    const isSaved = rememberedIds.includes(p.id);
                    return (
                      <div
                        key={p.id}
                        onClick={() => setActiveCardIndex(idx)}
                        className={`velvet-row flex cursor-pointer items-center gap-3 rounded-2xl p-3 ${
                          isCurrent ? 'ring-1 ring-[#FF85A2]/60' : ''
                        }`}
                      >
                        <img
                          src={p.primaryPhotoUrl}
                          alt={p.nickname}
                          className="h-12 w-12 shrink-0 rounded-full object-cover ring-2 ring-white/20"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-white">
                            {p.nickname}, {p.age}
                            {isSaved ? ' ♥' : ''}
                          </p>
                          <p className="truncate text-[10px] uppercase tracking-[0.06em] text-[#FFD4E0]/75">
                            {p.generalLocation}
                          </p>
                        </div>
                        <Link
                          href={`/profiles/${p.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="rounded-full border border-white/25 bg-black/20 px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-white/15"
                        >
                          Open
                        </Link>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ==================== VIEW MODE 2: LIST VIEW (Reference Screen 3) ==================== */}
        {viewMode === 'list' && filteredProfiles.length > 0 && (
          <div className="mx-auto mt-5 max-w-lg space-y-2.5">
            {filteredProfiles.map((p) => {
              const isSaved = rememberedIds.includes(p.id);
              return (
                <Link
                  key={p.id}
                  href={`/profiles/${p.id}`}
                  className="velvet-row flex items-center justify-between gap-3.5 rounded-2xl px-4 py-3"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <img
                      src={p.primaryPhotoUrl}
                      alt={p.nickname}
                      className="h-12 w-12 shrink-0 rounded-full object-cover ring-2 ring-[#FF85A2]/35"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-white">
                        {p.nickname}, {p.age} {isSaved ? '♥' : ''}
                      </p>
                      <p className="truncate text-[10px] font-medium uppercase tracking-[0.07em] text-[#FFD4E0]/78">
                        {p.generalLocation} • {p.interests[0] || 'Verified Member'}
                      </p>
                    </div>
                  </div>

                  <span className="inline-flex h-8 w-10 shrink-0 items-center justify-center rounded-full border border-white/28 bg-black/20 text-[#FFE4EC]">
                    <MoreHorizontal className="h-4 w-4" />
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
