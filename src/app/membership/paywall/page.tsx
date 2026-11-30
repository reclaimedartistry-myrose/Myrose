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
      <div className="velvet-stage rounded-[32px] px-5 py-7 sm:px-9 sm:py-9">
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

          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/22 bg-black/25 px-3 py-1 text-[11px] font-medium text-[#FFE4EC]">
            <Crown className="h-3.5 w-3.5 text-[#F43F6E]" />
            {settings.membershipDurationHours}h Access
          </span>
        </div>

        {/* Center Halo Emblem & Primary Headline */}
        <div className="mt-6 text-center">
          <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full border border-white/20 bg-[#5C0B22]/60 p-2 shadow-[0_12px_36px_rgba(0,0,0,0.5)]">
            <img
              src="/icons/icon-192.png"
              alt="My Rose"
              className="h-full w-full rounded-full object-cover"
            />
          </div>

          <h1 className="mt-5 text-2xl font-semibold tracking-[-0.024em] text-white sm:text-3xl">
            YOUR NEXT CONNECTION STARTS HERE.
          </h1>
          <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-[#FFE4EC]/82 sm:text-sm">
            Unlock access to approved My Rose profiles and discover people around you.
          </p>
        </div>

        {/* Active Pass Banner if Already Unlocked */}
        {ctx.activeMembership && (
          <div className="mt-6 rounded-2xl border border-emerald-400/35 bg-emerald-950/45 p-4">
            <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
              <div>
                <p className="text-xs font-semibold text-emerald-200">Active Pass Detected</p>
                <p className="mt-0.5 text-xs text-[#FFE4EC]/85">
                  Your 24-hour pass is currently active. Enter Discovery anytime.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <MembershipCountdown expiresAt={ctx.activeMembership.expiresAt} compact />
                <Link
                  href={`/discover?location=${encodeURIComponent(targetLocation)}`}
                  className="btn-burgundy px-4 py-2 text-xs"
                >
                  Open Discovery
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* Velvet Pricing Card */}
        <div className="velvet-card mt-7 rounded-[28px] p-6 sm:p-7">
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
          <p className="mt-2 rounded-2xl border border-white/12 bg-black/25 p-3.5 text-xs leading-relaxed text-[#FFD4E0]/78">
            {settings.promotionalText}
          </p>

          <ul className="mt-5 grid gap-2.5 text-xs text-[#FFE4EC]/90 sm:grid-cols-2">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F43F6E]" />
              <span>
                Full {settings.membershipDurationHours} hours from server payment verification
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F43F6E]" />
              <span>View all approved member photographs &amp; profiles</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F43F6E]" />
              <span>Filter by Akwa Ibom towns, age range &amp; interests</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F43F6E]" />
              <span>Zero auto-renewal — pay only when you choose</span>
            </li>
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
            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-3 text-[11px] text-[#FFD4E0]/68">
              <span className="inline-flex items-center gap-1">
                <CreditCard className="h-3 w-3 text-[#F43F6E]" /> Cards
              </span>
              <span className="inline-flex items-center gap-1">
                <Building2 className="h-3 w-3 text-[#F43F6E]" /> Bank Transfer
              </span>
              <span className="inline-flex items-center gap-1">
                <Smartphone className="h-3 w-3 text-[#F43F6E]" /> USSD
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3 text-[#F43F6E]" /> Instant Unlock
              </span>
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="h-3 w-3 text-[#F43F6E]" /> Anti-Duplicate
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
