import Link from 'next/link';
import {
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  Crown,
  MapPin,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { getAuthContext } from '@/lib/auth';
import { getPlatformSettings } from '@/lib/db';
import { MembershipCountdown } from '@/components/MembershipCountdown';
import { PaywallPurchaseButton } from '@/components/PaywallPurchaseButton';
import { InteractiveTiltSurface } from '@/components/InteractiveTiltSurface';

export default async function MembershipPaywallPage({
  searchParams,
}: {
  searchParams: Promise<{ location?: string; vibe?: string }>;
}) {
  const sp = await searchParams;
  const ctx = await getAuthContext();
  const settings = getPlatformSettings();
  const targetLocation = sp.location || ctx.user?.preferredLocation || 'Uyo, Akwa Ibom';
  const targetVibe = sp.vibe || null;

  return (
    <section className="mx-auto max-w-2xl px-3 pb-8 pt-2 sm:px-6">
      <div data-reveal="up" className="velvet-stage rounded-[32px] px-5 py-7 sm:px-9 sm:py-9">
        {/* Top Mode Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-white/90">
              DISCOVERY REGION
            </p>
            <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-[#FFD4E0]">
              <MapPin className="h-3.5 w-3.5 text-[#FDA4BA]" />
              {targetLocation}
              {targetVibe ? ` • ${targetVibe}` : ''}
            </p>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/22 bg-black/25 px-3 py-1 text-[11px] font-medium text-[#FFE4EC] transition hover:scale-105 hover:border-white/40">
            <Crown className="h-3.5 w-3.5 text-[#F43F6E]" />
            {settings.membershipDurationHours}h Access
          </span>
        </div>

        {/* Center Halo Emblem & Primary Headline */}
        <div data-reveal="scale" className="mt-6 text-center">
          <div className="animate-rose-float mx-auto flex h-24 w-24 items-center justify-center rounded-full border border-white/25 bg-[#5C0B22]/60 p-2 shadow-[0_14px_38px_rgba(0,0,0,0.55)] transition-transform duration-300 hover:scale-105">
            <img
              src="/images/center-rose.webp"
              alt="My Rose"
              className="h-full w-full rounded-full object-cover"
            />
          </div>

          <h1 className="mt-5 text-2xl font-semibold tracking-[-0.024em] text-white sm:text-3xl">
            YOUR NEXT CONNECTION STARTS HERE.
          </h1>
          <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-[#FFE4EC]/82 sm:text-sm">
            Unlock 24-hour full access to all approved My Rose profiles around you.
          </p>
        </div>

        {/* Active Pass Banner if Already Unlocked */}
        {ctx.activeMembership && (
          <div
            data-reveal="up"
            className="mt-6 rounded-2xl border border-emerald-400/35 bg-emerald-950/45 p-4"
          >
            <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
              <div>
                <p className="text-xs font-semibold text-emerald-200">Active Pass Detected</p>
                <p className="mt-0.5 text-xs text-[#FFE4EC]/85">
                  Your 24-hour pass is currently active. Enter Discovery anytime.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <MembershipCountdown expiresAt={ctx.activeMembership.expiresAt} compact />
                <Link href="/discover" className="btn-burgundy px-4 py-2 text-xs">
                  View All Roses
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* Interactive 3D Tilt Velvet Pricing Card */}
        <InteractiveTiltSurface maxTilt={5} className="mt-7 rounded-[28px]">
          <div data-reveal="up" className="velvet-card rounded-[28px] p-6 sm:p-7">
            <div className="flex flex-wrap items-baseline justify-between gap-4 border-b hairline-rose pb-5">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#FDA4BA]">
                  Daily Membership Package
                </p>
                <h2 className="mt-1 text-lg font-semibold text-white sm:text-xl">
                  {settings.membershipDurationHours}-Hour Full Discovery Pass
                </h2>
              </div>
              <div className="text-right">
                <span className="text-3xl font-semibold tabular-nums text-white">
                  ₦{settings.dailyMembershipPriceNgn.toLocaleString()}
                </span>
                <span className="block text-[11px] text-[#FFD4E0]/75">
                  NGN • One-time pass
                </span>
              </div>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-[#FFE4EC]/90">
              {settings.paymentDescription}
            </p>
            <p className="mt-2 rounded-2xl border border-white/12 bg-black/25 p-3.5 text-xs leading-relaxed text-[#FFD4E0]/78 transition hover:border-white/25 hover:bg-black/35">
              {settings.promotionalText}
            </p>

            <ul className="mt-5 grid gap-2.5 text-xs text-[#FFE4EC]/90 sm:grid-cols-2">
              {[
                `Full ${settings.membershipDurationHours} hours from server payment verification`,
                'View all approved Rose photographs & full profiles',
                'Filter by Akwa Ibom towns, age range & interests',
                'Zero auto-renewal — pay only when you choose',
              ].map((perk, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2 rounded-xl border border-transparent p-2 transition-all duration-200 hover:-translate-y-0.5 hover:border-white/12 hover:bg-white/[0.04]"
                >
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F43F6E]" />
                  <span>{perk}</span>
                </li>
              ))}
            </ul>

            <div className="mt-6">
              <PaywallPurchaseButton
                isSignedIn={Boolean(ctx.user)}
                isCustomer={ctx.user?.role === 'customer'}
                emailVerified={Boolean(ctx.user?.emailVerified)}
                ageVerified={Boolean(ctx.user?.ageVerified)}
                membershipAvailable={settings.membershipAvailable}
                priceNgn={settings.dailyMembershipPriceNgn}
                hasActivePass={Boolean(ctx.activeMembership)}
              />
            </div>

            <div className="mt-6 border-t hairline-rose pt-4 text-center">
              <p className="text-[11px] font-medium text-[#FFD4E0]/85">
                Secured by <strong className="text-white">Paystack</strong> • Server-Verified NGN
                Transactions
              </p>
              <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2.5 text-[11px] text-[#FFD4E0]/75">
                {[
                  { Icon: CreditCard, label: 'Cards' },
                  { Icon: Building2, label: 'Bank Transfer' },
                  { Icon: Smartphone, label: 'USSD' },
                  { Icon: Clock, label: 'Instant Unlock' },
                  { Icon: ShieldCheck, label: 'Anti-Duplicate' },
                ].map(({ Icon, label }) => (
                  <span
                    key={label}
                    className="inline-flex items-center gap-1 rounded-full border border-white/12 bg-black/20 px-2.5 py-1 transition hover:-translate-y-0.5 hover:border-white/30 hover:text-white"
                  >
                    <Icon className="h-3 w-3 text-[#F43F6E]" /> {label}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </InteractiveTiltSurface>
      </div>
    </section>
  );
}
