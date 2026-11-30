'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  CheckCircle2,
  Heart,
  MapPin,
  Navigation,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { RomanticRose3DScene } from '@/components/RomanticRose3DScene';
import { MembershipCountdown } from '@/components/MembershipCountdown';
import type { ActiveMembershipInfo, LocationItem, SessionUser } from '@/lib/types';

interface CustomerLocationConciergeProps {
  user: SessionUser;
  locations: LocationItem[];
  activeMembership: ActiveMembershipInfo | null;
  isAdmin: boolean;
  approvedCount: number;
  dailyPriceNgn: number;
  durationHours: number;
}

const AGE_PREFERENCES = [
  { id: 'all', label: 'All Adults (18+)' },
  { id: '21-27', label: '21 – 27 yrs' },
  { id: '24-32', label: '24 – 32 yrs' },
  { id: '28+', label: '28+ Mature' },
];

const VIBE_OPTIONS = [
  'Romantic Dinner & Lounge',
  'Genuine Dating & Connection',
  'Coastal Weekend Escape',
  'Art, Live Jazz & Conversation',
  'Social Companionship',
];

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

  const akwaIbomTowns = locations.filter((l) => l.isAkwaIbom);
  const otherLocations = locations.filter((l) => !l.isAkwaIbom);

  const [regionTab, setRegionTab] = useState<'akwa_ibom' | 'other'>('akwa_ibom');
  const [selectedLocation, setSelectedLocation] = useState<string>(
    user.preferredLocation || 'Uyo, Akwa Ibom'
  );
  const [selectedAgeRange, setSelectedAgeRange] = useState<string>('all');
  const [selectedVibe, setSelectedVibe] = useState<string>('Romantic Dinner & Lounge');
  const [locating, setLocating] = useState(false);
  const [geoNotice, setGeoNotice] = useState<string | null>(null);

  // Splash Screen State
  const [splashActive, setSplashActive] = useState(false);
  const [splashProgress, setSplashProgress] = useState(0);

  const firstName = user.fullName.split(' ')[0] || 'Guest';

  const handleDetectLocation = () => {
    setGeoNotice(null);
    if (typeof window === 'undefined' || !('geolocation' in navigator)) {
      setGeoNotice('Browser geolocation is unavailable. Select your preferred town below.');
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await fetch(
            `/api/locations?lat=${encodeURIComponent(pos.coords.latitude)}&lng=${encodeURIComponent(pos.coords.longitude)}`
          );
          const data = (await res.json()) as {
            resolved?: { label: string; isAkwaIbom: boolean } | null;
          };
          const resolved = data.resolved;
          if (resolved?.label) {
            setSelectedLocation(resolved.label);
            setRegionTab(resolved.isAkwaIbom ? 'akwa_ibom' : 'other');
            setGeoNotice(`Detected general area: ${resolved.label}`);
          }
        } catch {
          setGeoNotice('Could not look up town. Defaulting to Uyo, Akwa Ibom.');
        } finally {
          setLocating(false);
        }
      },
      () => {
        setLocating(false);
        setGeoNotice('Location permission declined — choose any town manually below.');
      },
      { enableHighAccuracy: false, timeout: 6500, maximumAge: 300_000 }
    );
  };

  const navigateAfterSplash = () => {
    const locParam = encodeURIComponent(selectedLocation);
    const vibeParam = encodeURIComponent(selectedVibe);
    if (activeMembership || isAdmin) {
      router.push(`/discover?location=${locParam}`);
    } else {
      router.push(`/membership/paywall?location=${locParam}&vibe=${vibeParam}`);
    }
  };

  useEffect(() => {
    if (!splashActive) return;

    const totalMs = 3400;
    const started = performance.now();
    const interval = setInterval(() => {
      const elapsed = performance.now() - started;
      const pct = Math.min(100, Math.round((elapsed / totalMs) * 100));
      setSplashProgress(pct);
      if (pct >= 100) {
        clearInterval(interval);
        navigateAfterSplash();
      }
    }, 45);

    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [splashActive]);

  const handleMeetARose = () => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('myrose_location', selectedLocation);
      localStorage.setItem('myrose_vibe', selectedVibe);
    }

    // Persist customer's chosen discovery location asynchronously
    fetch('/api/account', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ preferredLocation: selectedLocation }),
    }).catch(() => {});

    setSplashProgress(0);
    setSplashActive(true);
  };

  return (
    <>
      <section className="relative min-h-[calc(100dvh-4rem)] overflow-hidden bg-warmwhite py-10 sm:py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          {/* Top Personalised Welcome Strip */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#EFE4E6] bg-white px-6 py-4 shadow-rose">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-burgundy-700 font-serif text-xl font-bold text-white shadow-sm">
                {firstName.slice(0, 1).toUpperCase()}
              </div>
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-widest text-burgundy-700">
                  Signed In • Personal Discovery Concierge
                </span>
                <p className="text-sm font-semibold text-charcoal">
                  Welcome, {firstName}. Tailor your location &amp; preferences below.
                </p>
              </div>
            </div>

            {activeMembership ? (
              <div className="flex flex-wrap items-center gap-3">
                <MembershipCountdown expiresAt={activeMembership.expiresAt} compact />
                <Link
                  href={`/discover?location=${encodeURIComponent(selectedLocation)}`}
                  className="btn-outline-rose py-2 text-xs"
                >
                  Open Discovery Feed
                </Link>
              </div>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-burgundy-50 px-3.5 py-1.5 text-xs font-semibold text-burgundy-700">
                <Sparkles className="h-3.5 w-3.5" />
                {approvedCount}+ Verified Roses Ready
              </span>
            )}
          </div>

          {/* Main Concierge Grid */}
          <div className="mt-8 grid items-start gap-8 lg:grid-cols-12">
            {/* Left Interactive Location & Preferences Selector */}
            <div className="card-rose p-6 sm:p-9 lg:col-span-7">
              <span className="text-xs font-semibold uppercase tracking-widest text-burgundy-700">
                Step 1 of 2 • Set Your Discovery Stage
              </span>
              <h1 className="mt-1.5 font-serif text-3xl font-bold text-charcoal sm:text-4xl">
                Where would you like to meet your Rose?
              </h1>
              <p className="mt-2 text-sm text-charcoal-secondary">
                Select your town in Akwa Ibom State or across Nigeria, customize your companionship
                preferences, and tap <strong className="text-burgundy-700">Meet a Rose</strong>.
              </p>

              {/* Permission-based Geolocation Detector */}
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-burgundy-200/80 bg-burgundy-50/50 p-4">
                <div className="flex items-center gap-3">
                  <MapPin className="h-5 w-5 shrink-0 text-burgundy-700" />
                  <div>
                    <p className="text-xs text-charcoal-secondary">Currently Selected Area</p>
                    <p className="font-serif text-xl font-bold text-burgundy-700">
                      {selectedLocation}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleDetectLocation}
                  disabled={locating}
                  className="btn-outline-rose py-2 text-xs"
                >
                  <Navigation className="h-3.5 w-3.5" />
                  {locating ? 'Detecting...' : 'Use My Current Location'}
                </button>
              </div>

              {geoNotice && (
                <p className="mt-2.5 text-xs font-medium text-burgundy-700">{geoNotice}</p>
              )}

              {/* Region Tabs */}
              <div className="mt-6">
                <div className="inline-flex rounded-xl bg-warmwhite-subtle p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setRegionTab('akwa_ibom');
                      if (!selectedLocation.includes('Akwa Ibom')) {
                        setSelectedLocation('Uyo, Akwa Ibom');
                      }
                    }}
                    className={`rounded-lg px-4 py-2 text-xs font-semibold transition-all ${
                      regionTab === 'akwa_ibom'
                        ? 'bg-burgundy-700 text-white shadow-sm'
                        : 'text-charcoal-secondary hover:text-charcoal'
                    }`}
                  >
                    Akwa Ibom State (Primary)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRegionTab('other');
                      if (selectedLocation.includes('Akwa Ibom')) {
                        setSelectedLocation(
                          otherLocations[0]?.displayLabel || 'Calabar, Cross River'
                        );
                      }
                    }}
                    className={`rounded-lg px-4 py-2 text-xs font-semibold transition-all ${
                      regionTab === 'other'
                        ? 'bg-burgundy-700 text-white shadow-sm'
                        : 'text-charcoal-secondary hover:text-charcoal'
                    }`}
                  >
                    Other Nigerian Cities
                  </button>
                </div>

                {regionTab === 'akwa_ibom' ? (
                  <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    {akwaIbomTowns.map((loc) => {
                      const active = selectedLocation === loc.displayLabel;
                      return (
                        <button
                          key={loc.id}
                          type="button"
                          onClick={() => setSelectedLocation(loc.displayLabel)}
                          className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs font-medium transition-all ${
                            active
                              ? 'border-burgundy-700 bg-burgundy-700 font-semibold text-white shadow-sm'
                              : 'border-[#E5D7DA] bg-white text-charcoal hover:border-burgundy-300 hover:bg-warmwhite'
                          }`}
                        >
                          <span>{loc.town}</span>
                          {active && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    {otherLocations.map((loc) => {
                      const active = selectedLocation === loc.displayLabel;
                      return (
                        <button
                          key={loc.id}
                          type="button"
                          onClick={() => setSelectedLocation(loc.displayLabel)}
                          className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs font-medium transition-all ${
                            active
                              ? 'border-burgundy-700 bg-burgundy-700 font-semibold text-white shadow-sm'
                              : 'border-[#E5D7DA] bg-white text-charcoal hover:border-burgundy-300'
                          }`}
                        >
                          <span className="truncate">{loc.displayLabel}</span>
                          {active && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Discovery Preferences ("select his location and all") */}
              <div className="mt-7 border-t border-[#EFE4E6] pt-6">
                <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                  Preferred Age Range
                </label>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {AGE_PREFERENCES.map((ap) => (
                    <button
                      key={ap.id}
                      type="button"
                      onClick={() => setSelectedAgeRange(ap.id)}
                      className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition-all ${
                        selectedAgeRange === ap.id
                          ? 'border-burgundy-700 bg-burgundy-50 text-burgundy-700'
                          : 'border-[#E5D7DA] bg-white text-charcoal-secondary hover:border-burgundy-300'
                      }`}
                    >
                      {ap.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                  Desired Connection &amp; Companion Mood
                </label>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {VIBE_OPTIONS.map((vibe) => (
                    <button
                      key={vibe}
                      type="button"
                      onClick={() => setSelectedVibe(vibe)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all ${
                        selectedVibe === vibe
                          ? 'border-burgundy-700 bg-burgundy-700 text-white shadow-sm'
                          : 'border-[#E5D7DA] bg-white text-charcoal hover:border-burgundy-300'
                      }`}
                    >
                      <Heart className="h-3 w-3" />
                      {vibe}
                    </button>
                  ))}
                </div>
              </div>

              {/* Primary CTA: MEET A ROSE */}
              <div className="mt-8 border-t border-[#EFE4E6] pt-6">
                <button
                  type="button"
                  onClick={handleMeetARose}
                  className="group relative flex w-full items-center justify-center gap-3 overflow-hidden rounded-full bg-gradient-to-r from-[#560E21] via-[#7A1430] to-[#560E21] px-8 py-4 text-base font-bold tracking-wider text-white shadow-rose-lg transition-all duration-300 hover:scale-[1.01] hover:shadow-2xl"
                >
                  <Sparkles className="h-5 w-5 text-rosepink-300 transition-transform group-hover:rotate-12" />
                  <span>MEET A ROSE IN {selectedLocation.split(',')[0].toUpperCase()}</span>
                  <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
                </button>
                <p className="mt-2.5 text-center text-xs text-charcoal-muted">
                  {activeMembership
                    ? 'Your 24-hour pass is active — launches curated discovery.'
                    : `Next: Romantic Lounge Preview → ₦${dailyPriceNgn.toLocaleString()} / ${durationHours}-Hour Access Pass`}
                </p>
              </div>
            </div>

            {/* Right Romantic Editorial Visual & 3D Rose Showcase */}
            <div className="space-y-5 lg:col-span-5">
              <div className="relative overflow-hidden rounded-3xl border border-burgundy-200/40 bg-gradient-to-b from-[#2E0611] to-[#4D0C1E] p-3 text-white shadow-rose-lg">
                <div className="relative aspect-[4/5] overflow-hidden rounded-2xl">
                  <img
                    src="/images/hero-editorial.jpg"
                    alt="Meet a Rose in Akwa Ibom"
                    className="h-full w-full object-cover opacity-90"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#24040C] via-[#24040C]/25 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-6">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold text-rosepink-200 backdrop-blur-md">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Curated Selection • {selectedLocation}
                    </span>
                    <h2 className="mt-2.5 font-serif text-3xl font-bold leading-tight">
                      Discover beautiful women in {selectedLocation}.
                    </h2>
                    <p className="mt-1.5 text-xs leading-relaxed text-rosepink-100/85">
                      Every woman on MY ROSE is pre-authorised and verified by our team for genuine,
                      dignified adult companionship.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          FULL-SCREEN CINEMATIC 3D ROMANTIC SPLASH SCREEN -> PAYWALL
         ==================================================================== */}
      {splashActive && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Preparing your My Rose experience"
          className="fixed inset-0 z-[100] flex flex-col items-center justify-between overflow-hidden bg-gradient-to-b from-[#1D030A] via-[#3E0918] to-[#1A0309] px-6 py-12 text-center text-white"
        >
          {/* Full-screen Blooming 3D Velvet Rose & Floating Petals */}
          <RomanticRose3DScene variant="splash" className="absolute inset-0 z-0" />

          {/* Top Brand Crest */}
          <div className="relative z-10 flex items-center gap-2.5 rounded-full border border-rosepink-300/25 bg-white/10 px-4 py-1.5 backdrop-blur-md">
            <img
              src="/icons/icon-192.png"
              alt="My Rose"
              className="h-6 w-6 rounded-full object-cover"
            />
            <span className="text-xs font-bold tracking-[0.25em] text-rosepink-200">
              MY ROSE
            </span>
          </div>

          {/* Center Sequenced Romantic Messaging */}
          <div className="relative z-10 my-auto max-w-lg pt-36 sm:pt-44">
            <p className="text-xs font-semibold uppercase tracking-[0.28em] text-rosepink-300">
              {splashProgress < 40
                ? 'Discover. Connect. Find Your Rose.'
                : splashProgress < 78
                  ? `Curating ${selectedLocation}`
                  : 'Private Access Ready'}
            </p>

            <h2 className="mt-3 font-serif text-4xl font-bold leading-tight text-white drop-shadow-lg sm:text-5xl">
              {splashProgress < 45
                ? `Finding Your Rose in ${selectedLocation.split(',')[0]}...`
                : `Your Next Connection Starts Here.`}
            </h2>

            <p className="mx-auto mt-3 max-w-md text-sm text-rosepink-100/85">
              Matching <strong className="text-white">{selectedVibe}</strong> preferences with
              administrator-approved profiles around {selectedLocation}.
            </p>
          </div>

          {/* Bottom Progress Bar & Skip */}
          <div className="relative z-10 w-full max-w-sm space-y-3">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-gradient-to-r from-rosepink-300 via-white to-rosepink-400 transition-all duration-100"
                style={{ width: `${splashProgress}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-rosepink-200/80">
              <span className="tabular-nums">Preparing lounge • {splashProgress}%</span>
              <button
                type="button"
                onClick={navigateAfterSplash}
                className="font-semibold text-white underline hover:text-rosepink-200"
              >
                Skip to {activeMembership ? 'Discovery' : 'Access Pass'} →
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
