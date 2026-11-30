'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  ChevronDown,
  Heart,
  LocateFixed,
  MapPin,
  Radio,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { RomanticRose3DScene } from '@/components/RomanticRose3DScene';
import type { ActiveMembershipInfo, LocationItem, SessionUser } from '@/lib/types';

const COMPANIONSHIP_MODES = [
  'Romance',
  'Dinner & Lounge',
  'Weekend Escape',
  'Private Conversation',
  'Travel & Events',
];

const AGE_BRACKETS = [
  { label: 'Ages 20 – 26', value: '20-26' },
  { label: 'Ages 21 – 32', value: '21-32' },
  { label: 'Ages 25 – 38', value: '25-38' },
  { label: 'All Verified 18+', value: '18-60' },
];

interface CustomerLocationConciergeProps {
  user: SessionUser;
  locations: LocationItem[];
  activeMembership: ActiveMembershipInfo | null;
  isAdmin: boolean;
  approvedCount: number;
  dailyPriceNgn: number;
  durationHours: number;
}

export function CustomerLocationConcierge({
  user,
  locations,
  activeMembership,
  isAdmin,
  approvedCount,
  dailyPriceNgn,
  durationHours,
}: CustomerLocationConciergeProps) {
  const router = useRouter();

  const [selectedLocation, setSelectedLocation] = useState<string>(
    user.preferredLocation || 'Uyo, Akwa Ibom'
  );
  const [selectedMode, setSelectedMode] = useState<string>('Romance');
  const [selectedAgeRange, setSelectedAgeRange] = useState<string>('21-32');
  const [discoveryEnabled, setDiscoveryEnabled] = useState<boolean>(true);
  const [showPreferencesDrawer, setShowPreferencesDrawer] = useState<boolean>(false);

  const [locating, setLocating] = useState(false);
  const [geoMessage, setGeoMessage] = useState<string | null>(null);

  // Full-screen 3D Blooming Rose Splash Screen state
  const [showSplash, setShowSplash] = useState(false);
  const [splashProgress, setSplashProgress] = useState(0);
  const [splashStageText, setSplashStageText] = useState(
    'Preparing your private discovery lounge...'
  );

  useEffect(() => {
    const saved = localStorage.getItem('myrose_preferred_location');
    if (saved) setSelectedLocation(saved);
    const savedVibe = localStorage.getItem('myrose_preferred_vibe');
    if (savedVibe) setSelectedMode(savedVibe);
  }, []);

  const handleUseDeviceLocation = () => {
    if (!('geolocation' in navigator)) {
      setGeoMessage('Location services unavailable — choose a city below.');
      return;
    }

    setLocating(true);
    setGeoMessage(null);

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await fetch(
            `/api/locations?lat=${pos.coords.latitude}&lng=${pos.coords.longitude}`
          );
          const data = (await res.json()) as {
            resolved?: { displayLabel?: string };
          };
          if (data.resolved?.displayLabel) {
            setSelectedLocation(data.resolved.displayLabel);
            setGeoMessage(`Matched nearest city: ${data.resolved.displayLabel}`);
          }
        } catch {
          setGeoMessage('Could not resolve coordinates — select manually below.');
        } finally {
          setLocating(false);
        }
      },
      () => {
        setLocating(false);
        setGeoMessage('Location permission declined — select your city below.');
      },
      { enableHighAccuracy: false, timeout: 7000 }
    );
  };

  const handleMeetARose = async () => {
    localStorage.setItem('myrose_preferred_location', selectedLocation);
    localStorage.setItem('myrose_preferred_vibe', selectedMode);
    localStorage.setItem('myrose_preferred_age', selectedAgeRange);

    fetch('/api/account', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ preferredLocation: selectedLocation }),
    }).catch(() => {});

    setShowSplash(true);
    setSplashProgress(14);
    setSplashStageText(`Locating verified Roses near ${selectedLocation.split(',')[0]}...`);

    const t1 = setTimeout(() => {
      setSplashProgress(54);
      setSplashStageText(`Applying ${selectedMode} & ${selectedAgeRange} preferences...`);
    }, 1050);

    const t2 = setTimeout(() => {
      setSplashProgress(88);
      setSplashStageText(
        activeMembership || isAdmin
          ? 'Pass active — opening Member Discovery...'
          : 'Connecting to your 24-Hour Discovery Pass...'
      );
    }, 2150);

    const t3 = setTimeout(() => {
      setSplashProgress(100);
      const townOnly = selectedLocation.split(',')[0].trim();
      if (activeMembership || isAdmin) {
        router.push(`/discover?location=${encodeURIComponent(townOnly)}`);
      } else {
        router.push(
          `/membership/paywall?location=${encodeURIComponent(selectedLocation)}&vibe=${encodeURIComponent(selectedMode)}`
        );
      }
    }, 3250);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  };

  const akwaIbomCities = locations.filter((l) => l.isAkwaIbom);
  const otherCities = locations.filter((l) => !l.isAkwaIbom);
  const initials = user.fullName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <>
      {/* FULL-SCREEN ROMANTIC 3D BLOOMING ROSE SPLASH SCREEN */}
      {showSplash && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Opening MY ROSE"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[#0D0407]"
        >
          <div className="velvet-stage absolute inset-4 rounded-[36px] opacity-90 sm:inset-8" />
          <RomanticRose3DScene variant="splash" className="absolute inset-0 z-0" />

          <div className="relative z-10 mx-auto max-w-md px-6 text-center">
            <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full border border-white/20 bg-black/30 p-2 shadow-[0_0_50px_rgba(244,63,110,0.5)]">
              <img
                src="/icons/icon-192.png"
                alt="My Rose"
                className="h-full w-full rounded-full object-cover"
              />
            </div>

            <p className="mt-6 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#FDA4BA]">
              MY ROSE • AKWA IBOM
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-[-0.02em] text-white sm:text-3xl">
              Meeting Your Rose
            </h2>
            <p className="mt-2 min-h-[1.5rem] text-xs text-[#FFE4EC]/85">{splashStageText}</p>

            <div className="mx-auto mt-6 h-1.5 w-60 overflow-hidden rounded-full bg-black/40">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#FDA4BA] via-[#F43F6E] to-[#C81444] transition-all duration-700 ease-out"
                style={{ width: `${splashProgress}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* MAIN CURVED VELVET-RUBY CONCIERGE STAGE (modeled directly on Reference Screen 1) */}
      <section className="mx-auto max-w-xl px-3 pb-6 pt-2 sm:px-6">
        <div className="velvet-stage rounded-[32px] px-5 py-6 sm:px-8 sm:py-8">
          {/* Top Header inside Crimson Sheet: PROFILE MODE + DISCOVERY ON toggle */}
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-white/90">
                PROFILE MODE
              </p>
              <div className="relative mt-0.5 inline-flex items-center">
                <select
                  value={selectedMode}
                  onChange={(e) => setSelectedMode(e.target.value)}
                  aria-label="Select profile mode"
                  className="cursor-pointer appearance-none bg-transparent pr-4 text-xs font-medium uppercase tracking-[0.06em] text-[#FFD4E0] focus:outline-none"
                >
                  {COMPANIONSHIP_MODES.map((m) => (
                    <option key={m} value={m}>
                      {m.toUpperCase()}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none -ml-3.5 h-3.5 w-3.5 text-[#FFD4E0]" />
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <div className="text-right leading-tight">
                <span className="block text-[10px] font-semibold uppercase tracking-[0.08em] text-white/90">
                  DISCOVERY
                </span>
                <span className="block text-[10px] font-medium uppercase text-[#FFD4E0]/80">
                  {discoveryEnabled ? 'ON' : 'PAUSED'}
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={discoveryEnabled}
                onClick={() => setDiscoveryEnabled((v) => !v)}
                className={`relative h-7 w-12 rounded-full border border-white/25 p-0.5 transition ${
                  discoveryEnabled ? 'bg-[#5A0B21]/80' : 'bg-black/40'
                }`}
              >
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-full bg-white text-[9px] font-bold text-[#9E0E35] shadow transition-transform ${
                    discoveryEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                >
                  ||
                </span>
              </button>
            </div>
          </div>

          {/* Centerpiece Circular Halo Portrait & Flanking Quick-Controls (Reference Screen 1) */}
          <div className="mt-6 flex items-center justify-center gap-6 sm:gap-9">
            {/* Left Circular Button: GPS Locate */}
            <button
              type="button"
              onClick={handleUseDeviceLocation}
              disabled={locating}
              title="Use current GPS location"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-white/22 bg-black/20 text-[#FFE4EC] transition hover:border-white/50 hover:bg-black/35 disabled:opacity-50"
            >
              <LocateFixed className={`h-4 w-4 ${locating ? 'animate-spin' : ''}`} />
            </button>

            {/* Center Halo Ring */}
            <div className="relative flex h-36 w-36 items-center justify-center rounded-full border border-[#FF85A2]/22 bg-[#5E0A22]/55 p-2.5 shadow-[0_14px_40px_rgba(0,0,0,0.45)] sm:h-40 sm:w-40">
              <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-full border-2 border-[#E11D48]/60 bg-gradient-to-b from-[#3A0716] to-[#1A030A]">
                <img
                  src="/images/hero-editorial.jpg"
                  alt="My Rose Concierge"
                  className="h-full w-full object-cover opacity-85"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#24040D]/80 via-transparent to-transparent" />
                <span className="absolute bottom-2.5 rounded-full border border-white/20 bg-black/55 px-2.5 py-0.5 text-[10px] font-semibold tracking-wider text-white backdrop-blur-sm">
                  {initials} • 18+
                </span>
              </div>
            </div>

            {/* Right Circular Button: Toggle Age & Preferences */}
            <button
              type="button"
              onClick={() => setShowPreferencesDrawer((v) => !v)}
              title="Adjust age & preferences"
              className={`flex h-11 w-11 items-center justify-center rounded-full border transition ${
                showPreferencesDrawer
                  ? 'border-white/60 bg-[#E11D48] text-white'
                  : 'border-white/22 bg-black/20 text-[#FFE4EC] hover:border-white/50 hover:bg-black/35'
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" />
            </button>
          </div>

          {/* Centered Member Name + Heart */}
          <div className="mt-4 text-center">
            <h1 className="inline-flex items-center gap-1.5 text-lg font-semibold text-white sm:text-xl">
              {user.fullName}
              <Heart className="h-4 w-4 fill-white text-white" />
            </h1>
            {geoMessage && (
              <p className="mt-1 text-[11px] font-medium text-[#FDA4BA]">{geoMessage}</p>
            )}
          </div>

          {/* Clean Hairline Divider & Structured Metadata (matches Reference Screen 1) */}
          <div className="mt-5 space-y-4 border-t hairline-rose pt-5">
            {/* Location Selector Block */}
            <div>
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-semibold text-white/90">
                  Selected Location • Gender • Status
                </p>
                {isAdmin && (
                  <Link
                    href="/admin"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#FDA4BA] hover:text-white"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Admin Console →
                  </Link>
                )}
              </div>
              <p className="mt-0.5 text-xs text-[#FFD4E0]/85">
                {selectedLocation} • {user.gender || 'Adult'} •{' '}
                {activeMembership ? '24h Pass Active' : `${approvedCount} Verified Roses`}
              </p>

              {/* Quick Akwa Ibom Town Pills */}
              <div className="mt-3 flex flex-wrap gap-1.5">
                {akwaIbomCities.slice(0, 6).map((loc) => {
                  const active = selectedLocation === loc.displayLabel;
                  return (
                    <button
                      key={loc.id}
                      type="button"
                      onClick={() => setSelectedLocation(loc.displayLabel)}
                      className={`rounded-full px-3 py-1.5 text-[11px] font-medium transition ${
                        active ? 'velvet-pill-active' : 'velvet-pill py-1'
                      }`}
                    >
                      {loc.town}
                    </button>
                  );
                })}
              </div>

              {/* Full Nigerian City Dropdown */}
              <div className="mt-2.5">
                <select
                  value={selectedLocation}
                  onChange={(e) => setSelectedLocation(e.target.value)}
                  aria-label="Choose any Akwa Ibom town or Nigerian city"
                  className="input-rose py-2.5 text-xs"
                >
                  <optgroup label="Akwa Ibom State (Primary Region)">
                    {akwaIbomCities.map((l) => (
                      <option key={l.id} value={l.displayLabel}>
                        {l.displayLabel}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Major Nigerian Cities">
                    {otherCities.map((l) => (
                      <option key={l.id} value={l.displayLabel}>
                        {l.displayLabel}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>
            </div>

            {/* Optional Expanded Age & Mode Tuning */}
            {showPreferencesDrawer && (
              <div className="rounded-2xl border border-white/15 bg-black/25 p-3.5">
                <p className="mb-2 text-[11px] font-semibold text-white">Preferred Age Range</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {AGE_BRACKETS.map((ab) => (
                    <button
                      key={ab.value}
                      type="button"
                      onClick={() => setSelectedAgeRange(ab.value)}
                      className={`rounded-full px-3 py-1.5 text-[11px] font-medium transition ${
                        selectedAgeRange === ab.value ? 'velvet-pill-active' : 'velvet-pill'
                      }`}
                    >
                      {ab.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Mode & Pass Summary */}
            <div className="grid gap-3 border-t hairline-rose pt-4 sm:grid-cols-2">
              <div>
                <p className="text-[11px] font-semibold text-white/90">Discovery Preference</p>
                <p className="mt-0.5 text-xs text-[#FFD4E0]/80">
                  {selectedMode} • {selectedAgeRange} yrs
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold text-white/90">Daily Access Pass</p>
                <p className="mt-0.5 text-xs text-[#FFD4E0]/80">
                  {activeMembership
                    ? 'Unlocked & Active'
                    : `₦${dailyPriceNgn.toLocaleString()} / ${durationHours} Hours`}
                </p>
              </div>
            </div>

            <div>
              <p className="text-[11px] font-semibold text-white/90">About Concierge</p>
              <p className="mt-0.5 text-xs leading-relaxed text-[#FFD4E0]/72">
                Select your city above, then tap <strong className="text-white">Meet a Rose</strong>{' '}
                to curate verified profiles near {selectedLocation.split(',')[0]} and continue to{' '}
                {activeMembership || isAdmin ? 'Member Discovery' : 'the 24-Hour Access Pass'}.
              </p>
            </div>
          </div>

          {/* Primary CTA: MEET A ROSE */}
          <div className="mt-6 flex flex-col items-center gap-3">
            <button
              type="button"
              onClick={handleMeetARose}
              className="btn-burgundy w-full py-4 text-sm font-semibold tracking-wider"
            >
              <Radio className="h-4 w-4" />
              MEET A ROSE
              <ArrowRight className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-3 text-[11px] text-[#FFD4E0]/65">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3 text-[#F43F6E]" />
                {selectedLocation}
              </span>
              <span>•</span>
              <Link href="/discover" className="underline hover:text-white">
                {activeMembership || isAdmin ? 'Open Discovery Directly' : 'Preview Pass Details'}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
