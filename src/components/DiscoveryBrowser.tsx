'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Heart,
  LayoutDashboard,
  Link2,
  List as ListIcon,
  MoreHorizontal,
  Radio,
  RotateCcw,
  Search,
  X,
} from '@/components/PremiumIcons';
import { MembershipCountdown } from '@/components/MembershipCountdown';
import { InteractiveTiltSurface } from '@/components/InteractiveTiltSurface';
import { BookRoseModal } from '@/components/BookRoseModal';
import { ModernRangeSlider } from '@/components/ModernRangeSlider';
import { RoseAvailabilityBadge } from '@/components/RoseAvailabilityBadge';
import { VaultPersistenceSync } from '@/components/VaultPersistenceSync';
import { getLiveRoseAvailability } from '@/lib/booking-pricing';
import type { ActiveMembershipInfo, LocationItem, PublicMemberProfile } from '@/lib/types';

interface DiscoveryBrowserProps {
  initialProfiles: PublicMemberProfile[];
  locations: LocationItem[];
  initialLocationFilter: string;
  initialSavedOnly?: boolean;
  activeMembership: ActiveMembershipInfo | null;
  isAdminPreview: boolean;
  isRosePeerView?: boolean;
  viewerEmail?: string;
  viewerId?: string;
}

const FALLBACK_ROSE_AVATAR = '/images/center-rose.webp?v=3';

function handleAvatarImgError(e: React.SyntheticEvent<HTMLImageElement>) {
  const el = e.currentTarget;
  if (el.dataset.fallbackApplied === 'true') return;
  el.dataset.fallbackApplied = 'true';
  el.src = FALLBACK_ROSE_AVATAR;
}

export function DiscoveryBrowser({
  initialProfiles,
  locations,
  initialLocationFilter,
  initialSavedOnly = false,
  activeMembership,
  isAdminPreview,
  isRosePeerView = false,
  viewerEmail = '',
  viewerId = '',
}: DiscoveryBrowserProps) {
  const router = useRouter();
  const [profiles, setProfiles] = useState<PublicMemberProfile[]>(initialProfiles);
  const [bookingProfile, setBookingProfile] = useState<PublicMemberProfile | null>(null);
  const [search, setSearch] = useState('');
  const [locationFilter, setLocationFilter] = useState(initialLocationFilter || 'all');
  const [savedOnly, setSavedOnly] = useState(initialSavedOnly);
  const [minAge, setMinAge] = useState<number>(18);
  const [maxAge, setMaxAge] = useState<number>(80);
  const [interestFilter, setInterestFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'recent' | 'location' | 'age_asc' | 'age_desc'>('recent');

  const [viewMode, setViewMode] = useState<'grid' | 'card' | 'list'>('grid');
  const [radarOpen, setRadarOpen] = useState(false);
  const [activeCardIndex, setActiveCardIndex] = useState(0);
  const [cardAnim, setCardAnim] = useState<'idle' | 'next' | 'prev'>('idle');
  const [dragOffsetX, setDragOffsetX] = useState(0);
  const swipeStartRef = useRef<number | null>(null);
  const [poppedHeartId, setPoppedHeartId] = useState<string | null>(null);
  const [rememberedIds, setRememberedIds] = useState<string[]>([]);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);

  useEffect(() => {
    setProfiles(initialProfiles);
  }, [initialProfiles]);

  useEffect(() => {
    let cancelled = false;
    const refreshLiveProfiles = async () => {
      try {
        const res = await fetch('/api/profiles', { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as { profiles?: PublicMemberProfile[] };
        if (!cancelled && Array.isArray(data.profiles)) {
          setProfiles((prev) =>
            data.profiles!.length >= prev.length || prev.length === 0
              ? data.profiles!
              : prev
          );
        }
      } catch {
        // Non-fatal
      }
    };

    void refreshLiveProfiles();
    const onVaultRestored = () => {
      void refreshLiveProfiles();
    };
    window.addEventListener('myrose:vault-restored', onVaultRestored);
    return () => {
      cancelled = true;
      window.removeEventListener('myrose:vault-restored', onVaultRestored);
    };
  }, []);

  useEffect(() => {
    setSavedOnly(initialSavedOnly);
  }, [initialSavedOnly]);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('myrose_remembered') || '[]') as string[];
      if (Array.isArray(saved)) setRememberedIds(saved);
    } catch {}
  }, []);

  const toggleRemember = (id: string) => {
    setPoppedHeartId(id);
    window.setTimeout(() => setPoppedHeartId(null), 420);
    setRememberedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem('myrose_remembered', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const animateCardSwitch = (nextIdxFn: () => void, dir: 'next' | 'prev' = 'next') => {
    setCardAnim(dir);
    window.setTimeout(() => {
      nextIdxFn();
      setCardAnim('idle');
    }, 150);
  };

  const allInterests = useMemo(() => {
    const set = new Set<string>();
    profiles.forEach((p) => p.interests.forEach((i) => set.add(i)));
    return Array.from(set).sort();
  }, [profiles]);

  const filteredProfiles = useMemo(() => {
    const list = profiles.filter((p) => {
      if (dismissedIds.includes(p.id)) return false;
      if (savedOnly && !rememberedIds.includes(p.id)) return false;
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
      if (p.age < minAge || (maxAge < 80 && p.age > maxAge)) return false;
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
  }, [
    profiles,
    dismissedIds,
    savedOnly,
    rememberedIds,
    search,
    locationFilter,
    minAge,
    maxAge,
    interestFilter,
    sortBy,
  ]);

  const safeIndex =
    filteredProfiles.length > 0 ? activeCardIndex % filteredProfiles.length : 0;
  const spotlightProfile = filteredProfiles[safeIndex] || null;

  const handleClearAll = () => {
    setSearch('');
    setLocationFilter('all');
    setSavedOnly(false);
    setMinAge(18);
    setMaxAge(80);
    setInterestFilter('all');
    setDismissedIds([]);
    setActiveCardIndex(0);
  };

  const handleDismissCurrent = (id: string) => {
    animateCardSwitch(() => {
      setDismissedIds((prev) => [...prev, id]);
      setActiveCardIndex((prev) =>
        Math.min(prev, Math.max(0, filteredProfiles.length - 2))
      );
    }, 'next');
  };

  const handlePrevRose = () => {
    if (filteredProfiles.length <= 1) return;
    animateCardSwitch(() => {
      setActiveCardIndex((prev) => {
        const len = filteredProfiles.length;
        return len > 0 ? ((prev % len) - 1 + len) % len : 0;
      });
    }, 'prev');
  };

  const handleNextRose = () => {
    if (filteredProfiles.length <= 1) return;
    animateCardSwitch(() => {
      setActiveCardIndex((prev) => {
        const len = filteredProfiles.length;
        return len > 0 ? ((prev % len) + 1) % len : 0;
      });
    }, 'next');
  };

  const handleRewind = () => {
    if (dismissedIds.length > 0) {
      animateCardSwitch(() => {
        setDismissedIds((prev) => prev.slice(0, -1));
      }, 'prev');
      return;
    }
    handlePrevRose();
  };

  const akwaIbomLocs = locations.filter((l) => l.isAkwaIbom);
  const otherLocs = locations.filter((l) => !l.isAkwaIbom);

  return (
    <section
      className={`mx-auto max-w-4xl px-3 pt-1.5 sm:px-6 sm:pb-12 sm:pt-3 ${
        viewMode !== 'card' ? 'pb-16' : 'pb-3'
      }`}
    >
      {(isAdminPreview || (isRosePeerView && viewerId)) && (
        <VaultPersistenceSync
          scopeKey={isAdminPreview ? 'admin_master' : `member_${viewerId}`}
        />
      )}
      <div
        className="velvet-stage overflow-hidden rounded-3xl px-3.5 py-3.5 sm:rounded-[32px] sm:px-8 sm:py-8"
      >
        {/* Top Mode & Active Pass Strip — Clean single-row alignment on mobile */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setRadarOpen((v) => !v)}
            className="group min-w-0 text-left transition hover:opacity-95 active:scale-[0.98]"
          >
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-white/90">
              PROFILE MODE
            </p>
            <div className="mt-0.5 flex items-center gap-1 text-xs font-medium uppercase tracking-[0.05em] text-[#FFD4E0] group-hover:text-white">
              <span className="truncate">
                {savedOnly
                  ? `SAVED ROSES (${rememberedIds.length})`
                  : locationFilter === 'all'
                    ? 'ALL CITIES'
                    : locationFilter}
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${
                  radarOpen ? 'rotate-180' : ''
                }`}
              />
            </div>
          </button>

          <div className="flex shrink-0 items-center gap-2">
            {isRosePeerView ? (
              <Link
                href="/member/dashboard"
                className="whitespace-nowrap rounded-full border border-[#FF85A2]/45 bg-[#E11D48]/30 px-3 py-1 text-[11px] font-semibold text-[#FFE4EC] transition hover:bg-[#E11D48]"
              >
                ← My Profile
              </Link>
            ) : activeMembership ? (
              <MembershipCountdown
                expiresAt={activeMembership.expiresAt}
                compact
                onExpired={() => router.push('/membership/paywall')}
              />
            ) : (
              isAdminPreview && (
                <span className="whitespace-nowrap rounded-full border border-white/25 bg-black/30 px-2.5 py-1 text-[11px] font-semibold text-[#FDA4BA]">
                  Admin Preview
                </span>
              )
            )}
          </div>
        </div>

        {isAdminPreview && (
          <div className="mt-2.5 rounded-2xl border border-[#F43F6E]/45 bg-[#1B050D]/80 px-3.5 py-2 text-center text-[11px] text-[#FFE4EC]">
            <strong className="text-white">Admin Full Rose View (Admin Eyes Only):</strong>{' '}
            Showing all <strong className="text-white">{profiles.length}</strong> authorised Roses (Live, Awaiting Sign-In, Draft, Rejected &amp; Suspended). Tap any Rose to inspect all confidential details.
          </div>
        )}

        {isRosePeerView && (
          <div className="mt-2.5 rounded-2xl border border-[#FF85A2]/30 bg-black/25 px-3 py-2 text-center text-[11px] text-[#FFE4EC]/90">
            <strong className="text-white">Rose Peer Directory (View Only):</strong> Browse all available Roses on MY ROSE. Direct contact &amp; booking between Roses are disabled.
          </div>
        )}

        {/* Mobile-Clean Control Bar: Never overflows or wraps text inside pills */}
        <div className="mt-3 grid grid-cols-4 gap-1.5 sm:mx-auto sm:mt-5 sm:max-w-xl sm:gap-2.5">
          <button
            type="button"
            onClick={handleClearAll}
            className="velvet-pill min-w-0 px-2 py-2 text-[11px] sm:px-3.5 sm:text-xs"
          >
            <X className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">All</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSavedOnly((v) => !v);
              setActiveCardIndex(0);
            }}
            className={
              savedOnly
                ? 'velvet-pill-active inline-flex min-w-0 items-center justify-center gap-1 rounded-full px-2 py-2 text-[11px] font-medium sm:px-3.5 sm:text-xs'
                : 'velvet-pill min-w-0 px-2 py-2 text-[11px] sm:px-3.5 sm:text-xs'
            }
          >
            <Heart className={`h-3.5 w-3.5 shrink-0 ${savedOnly ? 'fill-current' : ''}`} />
            <span className="truncate">Saved</span>
          </button>

          <button
            type="button"
            onClick={() => setRadarOpen((v) => !v)}
            className={
              radarOpen || locationFilter !== 'all'
                ? 'velvet-pill-active inline-flex min-w-0 items-center justify-center gap-1 rounded-full px-2 py-2 text-[11px] font-medium sm:px-3.5 sm:text-xs'
                : 'velvet-pill min-w-0 px-2 py-2 text-[11px] sm:px-3.5 sm:text-xs'
            }
          >
            <Radio className={`h-3.5 w-3.5 shrink-0 ${radarOpen ? 'animate-pulse' : ''}`} />
            <span className="truncate">
              {locationFilter === 'all' ? 'Radar' : locationFilter}
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              setViewMode((m) =>
                m === 'grid' ? 'card' : m === 'card' ? 'list' : 'grid'
              )
            }
            className="velvet-pill-active inline-flex min-w-0 items-center justify-center gap-1 rounded-full px-2 py-2 text-[11px] font-semibold sm:px-3.5 sm:text-xs"
          >
            {viewMode === 'grid' ? (
              <>
                <LayoutDashboard className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Grid</span>
              </>
            ) : viewMode === 'card' ? (
              <>
                <CreditCard className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Swipe</span>
              </>
            ) : (
              <>
                <ListIcon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">List</span>
              </>
            )}
          </button>
        </div>

        {/* Expandable Radar & Filter Panel */}
        {radarOpen && (
          <div className="mt-4 rounded-2xl border border-white/18 bg-black/35 p-3.5 backdrop-blur-md transition-all duration-300 sm:p-4">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              <div className="relative min-w-0">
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
                <option value="all">All Cities ({profiles.length})</option>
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

            <div className="mt-4 grid grid-cols-1 gap-3 border-t border-white/10 pt-3.5 sm:grid-cols-12 sm:items-center">
              <div className="min-w-0 sm:col-span-8">
                <ModernRangeSlider
                  min={18}
                  max={80}
                  minValue={minAge}
                  maxValue={maxAge}
                  onChange={(nextMin, nextMax) => {
                    setMinAge(nextMin);
                    setMaxAge(nextMax);
                    setActiveCardIndex(0);
                  }}
                  label="Preferred Age Range"
                  unitSuffix=" yrs"
                />
              </div>
              <div className="text-right text-[11px] text-[#FFD4E0]/85 sm:col-span-4">
                <strong className="text-white">{filteredProfiles.length}</strong> Roses •{' '}
                <strong className="text-white">{rememberedIds.length}</strong> saved
              </div>
            </div>
          </div>
        )}

        {/* Micro-caption line */}
        <p className="mt-3.5 text-center text-[11px] leading-snug text-[#FFE4EC]/75">
          Showing <strong className="font-semibold text-white">{filteredProfiles.length}</strong> of{' '}
          <strong className="font-semibold text-white">{profiles.length}</strong> approved{' '}
          {profiles.length === 1 ? 'Rose' : 'Roses'} • Tap <strong className="font-semibold text-white">Grid / Swipe / List</strong> to switch view
        </p>

        {/* Empty State */}
        {filteredProfiles.length === 0 && (
          <div className="mx-auto mt-6 max-w-md rounded-2xl border border-white/15 bg-black/25 p-6 text-center sm:p-8">
            <p className="text-sm font-semibold text-white sm:text-base">
              {profiles.length === 0
                ? 'No Verified Roses Published Yet'
                : savedOnly
                  ? 'No Saved Roses Yet'
                  : 'No Profiles Match Current Radar'}
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-[#E2BEC8]">
              {profiles.length === 0
                ? 'Every Rose profile is individually verified by our curation team before publication. New approved profiles appear here immediately.'
                : savedOnly
                  ? 'Tap the heart icon on any Rose to save her here for quick access.'
                  : 'Clear your location or interest filter to view all verified MY ROSE members.'}
            </p>
            {profiles.length > 0 && (
              <button type="button" onClick={handleClearAll} className="btn-burgundy mt-4">
                Show All Approved Roses ({profiles.length})
              </button>
            )}
          </div>
        )}

        {/* ==================== VIEW MODE 0: ALL APPROVED ROSES PORTRAIT GRID (DEFAULT) ==================== */}
        {viewMode === 'grid' && filteredProfiles.length > 0 && (
          <div className="mt-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredProfiles.map((p, idx) => {
                const isSaved = rememberedIds.includes(p.id);
                const liveAvail = getLiveRoseAvailability(p);
                return (
                  <article
                    key={p.id}
                    className="velvet-card group flex flex-col overflow-hidden rounded-3xl border border-white/15 bg-black/30 p-3.5 transition duration-300 hover:border-[#FF85A2]/50"
                  >
                    <div className="relative aspect-[4/4.3] w-full overflow-hidden rounded-2xl bg-black/40">
                      <Link href={`/profiles/${p.id}`} className="block h-full w-full">
                        <img
                          src={p.primaryPhotoUrl}
                          alt={p.nickname}
                          draggable={false}
                          decoding="async"
                          onError={handleAvatarImgError}
                          className="rose-media-armor h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      </Link>
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
                      <div className="absolute left-2.5 top-2.5">
                        <RoseAvailabilityBadge
                          availabilityStatus={p.availabilityStatus}
                          bookedHours={p.bookedHours}
                          bookedAt={p.bookedAt}
                          bookedUntil={p.bookedUntil}
                          compact
                        />
                      </div>
                      <button
                        type="button"
                        aria-label={`Save ${p.nickname}`}
                        onClick={() => toggleRemember(p.id)}
                        className={` absolute right-2.5 top-2.5 inline-flex h-8 w-8 items-center justify-center rounded-full border backdrop-blur-md transition ${
                          isSaved
                            ? 'border-[#FF85A2] bg-[#E11D48] text-white'
                            : 'border-white/25 bg-black/45 text-white hover:bg-black/65'
                        }`}
                      >
                        <Heart className={`h-3.5 w-3.5 ${isSaved ? 'fill-current' : ''}`} />
                      </button>
                      <div className="pointer-events-none absolute bottom-2.5 left-3 right-3 flex items-end justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="truncate text-base font-bold text-white">
                            {p.nickname}, {p.age}
                          </h3>
                          <p className="truncate text-[11px] text-[#FFD4E0]/90">
                            {p.generalLocation}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveCardIndex(idx);
                            setViewMode('card');
                          }}
                          className="pointer-events-auto shrink-0 rounded-full border border-white/25 bg-black/50 px-2.5 py-1 text-[10px] font-semibold text-[#FFE4EC] hover:border-[#FF85A2] hover:text-white"
                        >
                          Spotlight
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-black/25 px-3 py-2 text-[11px]">
                      <div>
                        <span className="text-[#FFD4E0]/75">Short Time: </span>
                        <strong className="text-white">
                          ₦{p.shortTimePriceNgn.toLocaleString()}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[#FFD4E0]/75">Overnight: </span>
                        <strong className="text-white">
                          ₦{p.overnightPriceNgn.toLocaleString()}
                        </strong>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center gap-2">
                      <Link
                        href={`/profiles/${p.id}`}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-full border border-white/20 bg-white/10 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
                      >
                        <span>View Profile</span>
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                      </Link>
                      {!isRosePeerView && (
                        <button
                          type="button"
                          onClick={() => setBookingProfile(p)}
                          className={`inline-flex flex-1 items-center justify-center rounded-full border px-3 py-2 text-xs font-semibold transition ${
                            liveAvail.isAvailable
                              ? 'border-[#FF85A2]/55 bg-[#E11D48] text-white hover:bg-[#F43F6E]'
                              : 'border-amber-400/40 bg-amber-950/65 text-amber-200'
                          }`}
                        >
                          {liveAvail.isAvailable ? 'Book Rose' : 'Booked'}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}

        {/* ==================== VIEW MODE 1: MODERN COVERFLOW / SWIPE SLIDER ==================== */}
        {viewMode === 'card' && spotlightProfile && (
          <div className="mt-12 sm:mt-16">
            <div className="relative mx-auto max-w-lg px-1 sm:px-10">
              {/* Peek-Ahead Previous & Next Depth Cards (Desktop/Tablet Coverflow) */}
              {filteredProfiles.length > 1 && (
                <>
                  {(() => {
                    const prevP =
                      filteredProfiles[
                        (safeIndex - 1 + filteredProfiles.length) % filteredProfiles.length
                      ];
                    const nextP =
                      filteredProfiles[(safeIndex + 1) % filteredProfiles.length];
                    return (
                      <>
                        <div
                          aria-hidden="true"
                          onClick={() =>
                            animateCardSwitch(
                              () =>
                                setActiveCardIndex(
                                  (safeIndex - 1 + filteredProfiles.length) %
                                    filteredProfiles.length
                                ),
                              'prev'
                            )
                          }
                          className="hidden cursor-pointer overflow-hidden rounded-3xl border border-white/15 bg-[#3A0716]/65 p-3 opacity-45 blur-[0.5px] transition-all duration-300 hover:opacity-75 sm:absolute sm:left-0 sm:top-10 sm:block sm:w-44 sm:-translate-x-5 sm:scale-90 sm:-rotate-6"
                        >
                          <img
                            src={prevP.primaryPhotoUrl}
                            alt=""
                            draggable={false}
                            decoding="async"
                            onError={handleAvatarImgError}
                            className="rose-media-armor mx-auto h-16 w-16 rounded-full object-cover ring-2 ring-white/20"
                          />
                          <p className="mt-2 truncate text-center text-xs font-semibold text-white">
                            {prevP.nickname}, {prevP.age}
                          </p>
                        </div>

                        <div
                          aria-hidden="true"
                          onClick={() =>
                            animateCardSwitch(
                              () =>
                                setActiveCardIndex(
                                  (safeIndex + 1) % filteredProfiles.length
                                ),
                              'next'
                            )
                          }
                          className="hidden cursor-pointer overflow-hidden rounded-3xl border border-white/15 bg-[#3A0716]/65 p-3 opacity-45 blur-[0.5px] transition-all duration-300 hover:opacity-75 sm:absolute sm:right-0 sm:top-10 sm:block sm:w-44 sm:translate-x-5 sm:scale-90 sm:rotate-6"
                        >
                          <img
                            src={nextP.primaryPhotoUrl}
                            alt=""
                            draggable={false}
                            decoding="async"
                            onError={handleAvatarImgError}
                            className="rose-media-armor mx-auto h-16 w-16 rounded-full object-cover ring-2 ring-white/20"
                          />
                          <p className="mt-2 truncate text-center text-xs font-semibold text-white">
                            {nextP.nickname}, {nextP.age}
                          </p>
                        </div>
                      </>
                    );
                  })()}
                </>
              )}

              {/* Active Center Slide with Gesture Drag */}
              <div
                onPointerDown={(e) => {
                  const target = e.target as HTMLElement | null;
                  if (target?.closest('button, a')) return;
                  if (filteredProfiles.length <= 1) return;
                  swipeStartRef.current = e.clientX;
                }}
                onPointerMove={(e) => {
                  if (swipeStartRef.current === null) return;
                  const dx = e.clientX - swipeStartRef.current;
                  setDragOffsetX(Math.max(-140, Math.min(140, dx)));
                }}
                onPointerUp={() => {
                  if (swipeStartRef.current === null) return;
                  if (dragOffsetX <= -50 && filteredProfiles.length > 1) {
                    handleNextRose();
                  } else if (dragOffsetX >= 50 && filteredProfiles.length > 1) {
                    handlePrevRose();
                  }
                  swipeStartRef.current = null;
                  setDragOffsetX(0);
                }}
                onPointerCancel={() => {
                  swipeStartRef.current = null;
                  setDragOffsetX(0);
                }}
                className="relative z-10 mx-auto max-w-sm touch-pan-y select-none transition-transform duration-200 ease-out"
                style={{
                  transform: `translate3d(${dragOffsetX * 0.55}px, 0, 0) rotate(${(
                    dragOffsetX * 0.03
                  ).toFixed(2)}deg)`,
                }}
              >
                <InteractiveTiltSurface maxTilt={5} className="rounded-3xl sm:rounded-[28px]">
                  <div
                    className={`velvet-card relative rounded-3xl px-4 pb-4 pt-14 text-center transition-all duration-200 sm:rounded-[28px] sm:px-6 sm:pb-5 sm:pt-20 ${
                      cardAnim === 'next'
                        ? 'translate-x-5 scale-[0.96] opacity-40'
                        : cardAnim === 'prev'
                          ? '-translate-x-5 scale-[0.96] opacity-40'
                          : 'translate-x-0 scale-100 opacity-100'
                    }`}
                  >
                    {/* Overlapping Circular Portrait */}
                    <Link
                      href={`/profiles/${spotlightProfile.id}`}
                      className="group absolute -top-11 left-1/2 -translate-x-1/2 sm:-top-14"
                    >
                      <div className="relative h-24 w-24 overflow-hidden rounded-full border-[3px] border-[#F43F6E]/75 bg-[#2A0510] p-1 shadow-[0_14px_34px_rgba(0,0,0,0.65)] transition-all duration-300 group-hover:scale-108 group-hover:border-[#FDA4BA] group-hover:shadow-[0_0_32px_rgba(244,63,110,0.6)] sm:h-32 sm:w-32">
                        <img
                          src={spotlightProfile.primaryPhotoUrl}
                          alt={spotlightProfile.nickname}
                          draggable={false}
                          decoding="async"
                          onError={handleAvatarImgError}
                          className="rose-media-armor h-full w-full rounded-full object-cover transition-transform duration-500 group-hover:scale-110"
                        />
                      </div>
                    </Link>

                    <h2 className="mt-2 text-lg font-semibold tracking-[-0.02em] text-white sm:text-xl">
                      {spotlightProfile.nickname}, {spotlightProfile.age}
                    </h2>
                    <div className="mt-1.5 flex flex-wrap items-center justify-center gap-1.5">
                      <span className="text-[10px] font-medium uppercase tracking-[0.08em] text-[#FFD4E0]/78">
                        {spotlightProfile.generalLocation} •{' '}
                        {spotlightProfile.status === 'approved'
                          ? 'VERIFIED'
                          : spotlightProfile.status.replace(/_/g, ' ').toUpperCase()}
                      </span>
                      <RoseAvailabilityBadge
                        availabilityStatus={spotlightProfile.availabilityStatus}
                        bookedHours={spotlightProfile.bookedHours}
                        bookedAt={spotlightProfile.bookedAt}
                        bookedUntil={spotlightProfile.bookedUntil}
                      />
                    </div>
                    <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
                      <span className="rounded-full border border-[#FF85A2]/55 bg-black/40 px-2.5 py-0.5 text-[10px] font-bold tabular-nums text-white sm:text-[11px]">
                        Short Time: ₦{spotlightProfile.shortTimePriceNgn.toLocaleString()}
                      </span>
                      <span className="rounded-full border border-white/25 bg-black/40 px-2.5 py-0.5 text-[10px] font-bold tabular-nums text-[#FFD4E0] sm:text-[11px]">
                        Overnight: ₦{spotlightProfile.overnightPriceNgn.toLocaleString()}
                      </span>
                    </div>
                    <p className="mx-auto mt-2 line-clamp-2 max-w-xs text-xs leading-relaxed text-[#FFE4EC]/82">
                      {spotlightProfile.shortBio ||
                        (isAdminPreview
                          ? 'Authorised Rose — profile bio not entered yet.'
                          : '')}
                    </p>

                    {isAdminPreview && spotlightProfile.adminConfidential && (
                      <div className="mx-auto mt-2.5 max-w-xs rounded-2xl border border-[#F43F6E]/45 bg-[#1B050D]/85 px-3 py-2 text-left text-[11px] text-[#FFE4EC]">
                        <p className="text-[9px] font-bold uppercase tracking-[0.09em] text-[#FF9AB5]">
                          Admin Only • Confidential Summary
                        </p>
                        <p className="mt-0.5 truncate">
                          <strong className="text-white">Email:</strong>{' '}
                          {spotlightProfile.adminConfidential.email}
                        </p>
                        {spotlightProfile.adminConfidential.phoneNumber && (
                          <p className="truncate">
                            <strong className="text-white">Phone:</strong>{' '}
                            {spotlightProfile.adminConfidential.phoneNumber}
                          </p>
                        )}
                        {(spotlightProfile.adminConfidential.legalFirstName ||
                          spotlightProfile.adminConfidential.legalLastName) && (
                          <p className="truncate">
                            <strong className="text-white">Legal Name:</strong>{' '}
                            {`${spotlightProfile.adminConfidential.legalFirstName} ${spotlightProfile.adminConfidential.legalLastName}`.trim()}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Interest Micro-Tags */}
                    <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
                      {spotlightProfile.interests.slice(0, 3).map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => setInterestFilter((cur) => (cur === tag ? 'all' : tag))}
                          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-medium transition hover:-translate-y-0.5 active:scale-95 ${
                            interestFilter === tag
                              ? 'border-white/50 bg-[#E11D48] text-white'
                              : 'border-white/16 bg-black/20 text-[#FFD4E0]/85 hover:border-white/35'
                          }`}
                        >
                          {tag}
                        </button>
                      ))}
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                      {!isRosePeerView &&
                        !isAdminPreview &&
                        (getLiveRoseAvailability(spotlightProfile).isAvailable ? (
                          <button
                            type="button"
                            onClick={() => setBookingProfile(spotlightProfile)}
                            className="btn-burgundy px-5 py-2 text-[11px] font-semibold uppercase tracking-[0.08em]"
                          >
                            Book {spotlightProfile.nickname}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setBookingProfile(spotlightProfile)}
                            className="rounded-full border border-amber-400/45 bg-amber-950/65 px-4 py-2 text-[11px] font-semibold text-amber-200 transition hover:bg-amber-950/85"
                          >
                            {getLiveRoseAvailability(spotlightProfile).compactLabel}
                          </button>
                        ))}
                      <Link
                        href={`/profiles/${spotlightProfile.id}`}
                        className={
                          isRosePeerView || isAdminPreview
                            ? 'btn-burgundy px-5 py-2 text-[11px] font-semibold uppercase tracking-[0.08em]'
                            : 'btn-outline-rose px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.08em]'
                        }
                      >
                        {isAdminPreview
                          ? `Full Profile & Details`
                          : isRosePeerView
                            ? `View ${spotlightProfile.nickname}`
                            : 'Profile'}
                      </Link>
                    </div>

                    {/* Tactile Bottom Action Strip inside Card: Symmetric Back & Forward + Skip / Save / Profile */}
                    <div className="mt-3.5 flex items-center justify-center gap-2 border-t hairline-rose pt-3.5 sm:mt-5 sm:gap-3 sm:pt-4">
                      <button
                        type="button"
                        onClick={handleRewind}
                        disabled={filteredProfiles.length <= 1 && dismissedIds.length === 0}
                        aria-label="Back to previous Rose"
                        title="Back / Previous Rose"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/25 bg-black/25 text-[#FFE4EC] transition-all duration-200 hover:-translate-y-0.5 hover:scale-105 hover:border-[#FDA4BA] hover:bg-[#E11D48] hover:text-white active:scale-90 disabled:pointer-events-none disabled:opacity-40 sm:h-10 sm:w-10"
                      >
                        {dismissedIds.length > 0 ? (
                          <RotateCcw className="h-4 w-4" />
                        ) : (
                          <ChevronLeft className="h-4 w-4" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDismissCurrent(spotlightProfile.id)}
                        aria-label="Skip for now"
                        title="Skip for now"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/22 bg-black/20 text-[#FFE4EC] transition-all duration-200 hover:-translate-y-0.5 hover:scale-105 hover:border-rose-300 hover:bg-rose-950/60 active:scale-90 sm:h-10 sm:w-10"
                      >
                        <X className="h-4 w-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          toggleRemember(spotlightProfile.id);
                          if (filteredProfiles.length > 1) {
                            handleNextRose();
                          }
                        }}
                        aria-label="Save Rose"
                        title="Save Rose"
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-all duration-200 hover:-translate-y-0.5 hover:scale-105 active:scale-90 sm:h-10 sm:w-10 ${
                          rememberedIds.includes(spotlightProfile.id)
                            ? 'border-white/60 bg-[#E11D48] text-white shadow-[0_0_18px_rgba(225,29,72,0.65)]'
                            : 'border-white/22 bg-black/20 text-[#FFE4EC] hover:border-white/50 hover:bg-black/35'
                        } ${poppedHeartId === spotlightProfile.id ? 'animate-heart-pop' : ''}`}
                      >
                        <Check className="h-4 w-4" />
                      </button>

                      <Link
                        href={`/profiles/${spotlightProfile.id}`}
                        aria-label="Open full profile"
                        title="Open full profile"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/22 bg-black/20 text-[#FFE4EC] transition-all duration-200 hover:-translate-y-0.5 hover:scale-105 hover:border-white/50 hover:bg-black/35 active:scale-90 sm:h-10 sm:w-10"
                      >
                        <Link2 className="h-4 w-4" />
                      </Link>

                      <button
                        type="button"
                        onClick={handleNextRose}
                        disabled={filteredProfiles.length <= 1}
                        aria-label="Forward to next Rose"
                        title="Forward / Next Rose"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/25 bg-black/25 text-[#FFE4EC] transition-all duration-200 hover:-translate-y-0.5 hover:scale-105 hover:border-[#FDA4BA] hover:bg-[#E11D48] hover:text-white active:scale-90 disabled:pointer-events-none disabled:opacity-40 sm:h-10 sm:w-10"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </InteractiveTiltSurface>
              </div>

              {/* Side Prev / Next Slider Buttons — rendered above 3D card at z-30 for crisp clickability */}
              {filteredProfiles.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous Rose"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      handlePrevRose();
                    }}
                    className="absolute left-1 top-1/2 z-30 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/30 bg-black/65 text-white shadow-xl backdrop-blur-md transition hover:scale-110 hover:border-[#FDA4BA] hover:bg-[#E11D48] active:scale-95 sm:left-0"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>

                  <button
                    type="button"
                    aria-label="Next Rose"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleNextRose();
                    }}
                    className="absolute right-1 top-1/2 z-30 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/30 bg-black/65 text-white shadow-xl backdrop-blur-md transition hover:scale-110 hover:border-[#FDA4BA] hover:bg-[#E11D48] active:scale-95 sm:right-0"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}

              {/* Modern Capsule Pagination Bar with Back / Forward Controls — Never wraps '1 / 6' vertically! */}
              {filteredProfiles.length > 1 && (
                <div className="mt-4 flex flex-col items-center gap-2.5">
                  <div className="flex w-full max-w-xs items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={handlePrevRose}
                      className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-white/20 bg-black/35 px-3 py-1 text-[11px] font-semibold text-[#FFE4EC] transition hover:border-[#FDA4BA]/60 hover:bg-[#E11D48] hover:text-white active:scale-95"
                    >
                      <ChevronLeft className="h-3.5 w-3.5 shrink-0" />
                      <span>Back</span>
                    </button>

                    <span className="shrink-0 whitespace-nowrap rounded-full border border-white/14 bg-black/28 px-3 py-1 text-[11px] font-semibold tabular-nums text-[#FFE4EC]">
                      {safeIndex + 1} / {filteredProfiles.length}
                    </span>

                    <button
                      type="button"
                      onClick={handleNextRose}
                      className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-white/20 bg-black/35 px-3 py-1 text-[11px] font-semibold text-[#FFE4EC] transition hover:border-[#FDA4BA]/60 hover:bg-[#E11D48] hover:text-white active:scale-95"
                    >
                      <span>Forward</span>
                      <ChevronRight className="h-3.5 w-3.5 shrink-0" />
                    </button>
                  </div>

                  <div className="flex max-w-full flex-wrap items-center justify-center gap-1.5 px-2">
                    {filteredProfiles.map((item, idx) => (
                      <button
                        key={item.id}
                        type="button"
                        aria-label={`Slide to ${item.nickname}`}
                        onClick={() =>
                          animateCardSwitch(
                            () => setActiveCardIndex(idx),
                            idx > safeIndex ? 'next' : 'prev'
                          )
                        }
                        className={`h-2 shrink-0 rounded-full transition-all duration-300 ${
                          idx === safeIndex
                            ? 'w-7 bg-gradient-to-r from-[#FDA4BA] to-[#F43F6E] shadow-[0_0_10px_rgba(244,63,110,0.75)]'
                            : 'w-2 bg-white/25 hover:bg-white/50'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Scroll-Revealed Interactive Grid of All Approved Roses — Zero Overflow on Any Mobile Screen! */}
            {filteredProfiles.length > 0 && (
              <div className="mt-7 border-t hairline-rose pt-5 sm:mt-9 sm:pt-6">
                <div className="mb-3 flex items-center justify-between gap-2 text-xs">
                  <span className="min-w-0 truncate font-semibold text-white/95">
                    {isAdminPreview
                      ? `All Authorised Roses (${filteredProfiles.length})`
                      : `All Approved Roses (${filteredProfiles.length})`}
                  </span>
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    className="shrink-0 whitespace-nowrap text-[11px] font-medium text-[#FDA4BA] transition hover:translate-x-0.5 hover:text-white"
                  >
                    List View →
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3">
                  {filteredProfiles.map((p, idx) => {
                    const isCurrent = p.id === spotlightProfile.id;
                    const isSaved = rememberedIds.includes(p.id);
                    return (
                      <div
                        key={p.id}
                        onClick={() => {
                          animateCardSwitch(() => setActiveCardIndex(idx), 'next');
                        }}
                        className={`velvet-row group flex min-w-0 w-full cursor-pointer items-center gap-2.5 overflow-hidden rounded-2xl p-2.5 sm:gap-3 sm:p-3 ${
                          isCurrent ? 'ring-1 ring-[#FF85A2]/75 bg-[#B81442]/35' : ''
                        }`}
                      >
                        <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full ring-2 ring-white/25 transition-all duration-300 group-hover:ring-[#FDA4BA] sm:h-12 sm:w-12">
                          <img
                            src={p.primaryPhotoUrl}
                            alt={p.nickname}
                            draggable={false}
                            decoding="async"
                            onError={handleAvatarImgError}
                            className="rose-media-armor h-full w-full rounded-full object-cover transition-transform duration-500 group-hover:scale-110"
                          />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <p className="truncate text-sm font-semibold text-white">
                              {p.nickname}, {p.age}
                              {isSaved ? ' ♥' : ''}
                            </p>
                            {isAdminPreview && p.status !== 'approved' && (
                              <span className="shrink-0 rounded-full border border-amber-400/45 bg-amber-950/65 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-200">
                                {p.status === 'awaiting_registration'
                                  ? 'Awaiting'
                                  : p.status.replace(/_/g, ' ')}
                              </span>
                            )}
                          </div>
                          <p className="truncate text-[11px] text-[#FFD4E0]/85">
                            <span className="whitespace-nowrap font-semibold text-white">
                              ₦{p.shortTimePriceNgn.toLocaleString()}
                            </span>{' '}
                            / ₦{p.overnightPriceNgn.toLocaleString()} • {p.lga}
                          </p>
                          <div className="mt-1">
                            <RoseAvailabilityBadge
                              availabilityStatus={p.availabilityStatus}
                              bookedHours={p.bookedHours}
                              bookedAt={p.bookedAt}
                              bookedUntil={p.bookedUntil}
                              compact
                            />
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          {!isRosePeerView && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setBookingProfile(p);
                              }}
                              className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-2.5 py-1.5 text-[11px] font-semibold transition active:scale-95 ${
                                getLiveRoseAvailability(p).isAvailable
                                  ? 'border-[#FF85A2]/55 bg-[#E11D48] text-white hover:bg-[#F43F6E]'
                                  : 'border-amber-400/40 bg-amber-950/65 text-amber-200'
                              }`}
                            >
                              {getLiveRoseAvailability(p).isAvailable ? 'Book' : 'Booked'}
                            </button>
                          )}

                          <Link
                            href={`/profiles/${p.id}`}
                            onClick={(e) => e.stopPropagation()}
                            aria-label={`View ${p.nickname} profile`}
                            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/25 bg-black/25 text-white transition-all duration-200 hover:border-white/55 hover:bg-black/45 active:scale-95"
                          >
                            <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ==================== VIEW MODE 2: INTERACTIVE LIST VIEW ==================== */}
        {viewMode === 'list' && filteredProfiles.length > 0 && (
          <div className="mx-auto mt-5 max-w-lg space-y-2.5">
            {filteredProfiles.map((p, idx) => {
              const isSaved = rememberedIds.includes(p.id);
              return (
                <div
                  key={p.id}
                  className="velvet-row group flex min-w-0 w-full items-center justify-between gap-2.5 overflow-hidden rounded-2xl px-3 py-2.5 sm:px-4 sm:py-3"
                >
                  <Link href={`/profiles/${p.id}`} className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
                    <div className="h-11 w-11 shrink-0 overflow-hidden rounded-full ring-2 ring-[#FF85A2]/35 transition-all duration-300 group-hover:ring-[#FDA4BA] sm:h-12 sm:w-12">
                      <img
                        src={p.primaryPhotoUrl}
                        alt={p.nickname}
                        draggable={false}
                        decoding="async"
                        onError={handleAvatarImgError}
                        className="rose-media-armor h-full w-full rounded-full object-cover transition-transform duration-500 group-hover:scale-110"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-white">
                        {p.nickname}, {p.age} {isSaved ? '♥' : ''}
                      </p>
                      <p className="truncate text-[11px] text-[#FFD4E0]/85">
                        <strong className="whitespace-nowrap text-white">
                          ₦{p.shortTimePriceNgn.toLocaleString()}
                        </strong>{' '}
                        / ₦{p.overnightPriceNgn.toLocaleString()} • {p.generalLocation}
                      </p>
                      <div className="mt-1">
                        <RoseAvailabilityBadge
                          availabilityStatus={p.availabilityStatus}
                          bookedHours={p.bookedHours}
                          bookedAt={p.bookedAt}
                          bookedUntil={p.bookedUntil}
                          compact
                        />
                      </div>
                    </div>
                  </Link>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {!isRosePeerView && (
                      <button
                        type="button"
                        onClick={() => setBookingProfile(p)}
                        className={`shrink-0 whitespace-nowrap rounded-full border px-2.5 py-1.5 text-[11px] font-semibold transition sm:px-3 ${
                          getLiveRoseAvailability(p).isAvailable
                            ? 'border-[#FF85A2]/55 bg-[#E11D48] text-white hover:bg-[#F43F6E]'
                            : 'border-amber-400/40 bg-amber-950/65 text-amber-200'
                        }`}
                      >
                        {getLiveRoseAvailability(p).isAvailable ? 'Book' : 'Booked'}
                      </button>
                    )}
                    <Link
                      href={`/profiles/${p.id}`}
                      aria-label={`Open ${p.nickname}`}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/28 bg-black/20 text-[#FFE4EC] transition-all duration-200 hover:border-white/55 hover:bg-black/40 hover:text-white"
                    >
                      <MoreHorizontal className="h-4 w-4 shrink-0" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Customer Rose Booking Modal (Disabled in Rose Peer View) */}
      {!isRosePeerView && (
        <BookRoseModal
          profile={bookingProfile}
          defaultEmail={viewerEmail}
          onClose={() => setBookingProfile(null)}
        />
      )}
    </section>
  );
}
