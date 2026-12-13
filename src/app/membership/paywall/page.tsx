import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  Crown,
  MapPin,
  ShieldCheck,
  Smartphone,
} from '@/components/PremiumIcons';
import { getAuthContext } from '@/lib/auth';
import { getPlatformSettings } from '@/lib/db';
import { MembershipCountdown } from '@/components/MembershipCountdown';
import { PaywallPurchaseButton } from '@/components/PaywallPurchaseButton';
import { InteractiveTiltSurface } from '@/components/InteractiveTiltSurface';
import { SignalRoseStageButton } from '@/components/SignalRoseStageButton';

export default async function MembershipPaywallPage({
  searchParams,
}: {
  searchParams: Promise<{ location?: string; vibe?: string }>;
}) {
  const sp = await searchParams;
  const ctx = await getAuthContext();
  if (ctx.user?.role === 'member') {
    redirect('/member/dashboard');
  }
  const settings = getPlatformSettings();
  const targetLocation = sp.location || ctx.user?.preferredLocation || 'Uyo, Akwa Ibom';
  const targetVibe = sp.vibe || null;

  return (
    <section className="mx-auto max-w-2xl px-3 pb-3 pt-1.5 sm:px-6 sm:pb-8 sm:pt-3">
      <div
        data-reveal="up"
        className="velvet-stage rounded-3xl px-3.5 py-4 sm:rounded-[32px] sm:px-9 sm:py-8"
      >
        {/* Top Mode Strip — Single-line mobile alignment */}
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-white/90">
              DISCOVERY REGION
            </p>
            <p className="mt-0.5 flex items-center gap-1 truncate text-xs font-medium text-[#FFD4E0]">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#FDA4BA]" />
              <span className="truncate">
                {targetLocation}
                {targetVibe ? ` • ${targetVibe}` : ''}
              </span>
            </p>
          </div>

          <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/22 bg-black/25 px-3 py-1 text-[11px] font-medium text-[#FFE4EC]">
            <Crown className="h-3.5 w-3.5 shrink-0 text-[#F43F6E]" />
            {settings.membershipDurationHours}h Access
          </span>
        </div>

        {/* Signal-Emitting Rose — Zero Write-Up Underneath; Clicking Opens Next Stage */}
        <div data-reveal="scale" className="mt-3 text-center sm:mt-5">
          <SignalRoseStageButton
            href={ctx.activeMembership ? '/discover' : undefined}
            targetActionSelector={ctx.activeMembership ? undefined : '#paywall-primary-stage-action'}
            ariaLabel={
              ctx.activeMembership
                ? 'Open approved Roses'
                : `Continue to ${settings.membershipDurationHours}-hour discovery pass`
            }
            size="md"
          />
        </div>

        {/* Active Pass Banner if Already Unlocked */}
        {ctx.activeMembership && (
          <div
            data-reveal="up"
            className="mt-3.5 rounded-2xl border border-emerald-400/35 bg-emerald-950/45 p-3.5 sm:mt-5 sm:p-4"
          >
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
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

        {/* Clean Pricing Container (Fits inside locked mobile screen, 3D tilt on desktop) */}
        <InteractiveTiltSurface maxTilt={5} className="mt-3.5 rounded-2xl sm:mt-6 sm:rounded-[28px]">
          <div
            data-reveal="up"
            className="rounded-2xl border border-white/15 bg-black/30 p-3.5 backdrop-blur-md sm:velvet-card sm:rounded-[28px] sm:p-7"
          >
            {/* Mobile-clean stacked/aligned header & price */}
            <div className="flex items-baseline justify-between gap-2 border-b hairline-rose pb-3 sm:pb-5">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#FDA4BA] sm:text-[11px]">
                  Daily Membership
                </p>
                <h1 className="mt-0.5 truncate text-sm font-semibold text-white sm:text-xl">
                  {settings.membershipDurationHours}-Hour Discovery Pass
                </h1>
              </div>
              <div className="shrink-0 text-right">
                <span className="text-xl font-semibold tabular-nums text-white sm:text-3xl">
                  ₦{settings.dailyMembershipPriceNgn.toLocaleString()}
                </span>
                <span className="block text-[10px] text-[#FFD4E0]/75 sm:text-[11px]">
                  One-time pass
                </span>
              </div>
            </div>

            <p className="mt-3 hidden text-xs leading-relaxed text-[#FFE4EC]/90 sm:block">
              {settings.paymentDescription}
            </p>

            <ul className="mt-3 grid grid-cols-1 gap-1.5 text-[11px] text-[#FFE4EC]/90 sm:mt-4 sm:grid-cols-2 sm:gap-2.5 sm:text-xs">
              {[
                `Full ${settings.membershipDurationHours} hours from server verification`,
                'View all approved Rose photographs & profiles',
                'Filter by Akwa Ibom towns, age & interests',
                'Zero auto-renewal — pay only when you choose',
              ].map((perk, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-2 transition-all duration-200 hover:border-white/20 hover:bg-white/[0.06] sm:p-2.5"
                >
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F43F6E]" />
                  <span className="leading-snug">{perk}</span>
                </li>
              ))}
            </ul>

            <div className="mt-3.5 sm:mt-6">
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

            <div className="mt-3.5 border-t hairline-rose pt-3 text-center sm:mt-5 sm:pt-4">
              <p className="text-[10px] font-medium text-[#FFD4E0]/85 sm:text-[11px]">
                Secured by <strong className="text-white">Paystack</strong> • Server-Verified NGN
              </p>
              <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5 text-[10px] text-[#FFD4E0]/78 sm:gap-2 sm:text-[11px]">
                {[
                  { Icon: CreditCard, label: 'Cards' },
                  { Icon: Building2, label: 'Transfer' },
                  { Icon: Smartphone, label: 'USSD' },
                  { Icon: Clock, label: 'Instant' },
                  { Icon: ShieldCheck, label: 'Verified' },
                ].map(({ Icon, label }) => (
                  <span
                    key={label}
                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-white/12 bg-black/25 px-2.5 py-1 transition hover:border-white/30 hover:text-white"
                  >
                    <Icon className="h-3 w-3 shrink-0 text-[#F43F6E]" /> {label}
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
