import Link from 'next/link';
import {
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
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
  const targetLocation =
    sp.location || ctx.user?.preferredLocation || 'Uyo, Akwa Ibom';
  const targetVibe = sp.vibe || null;

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
      <div className="text-center">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-burgundy-200 bg-white px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-burgundy-700">
            <MapPin className="h-3.5 w-3.5" />
            Discovery Region: {targetLocation}
          </span>
          {targetVibe && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-burgundy-50 px-3.5 py-1.5 text-xs font-medium text-burgundy-700">
              {targetVibe}
            </span>
          )}
        </div>

        <h1 className="mt-5 font-serif text-4xl font-bold tracking-tight text-charcoal sm:text-5xl">
          YOUR NEXT CONNECTION STARTS HERE.
        </h1>

        <p className="mx-auto mt-3 max-w-xl text-base leading-relaxed text-charcoal-secondary sm:text-lg">
          Unlock access to approved My Rose profiles and discover people around you.
        </p>
      </div>

      {/* Active Pass Notice if customer already holds one */}
      {ctx.activeMembership && (
        <div className="mt-8 rounded-3xl border border-emerald-200 bg-emerald-50/70 p-6">
          <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                Active Membership Detected
              </p>
              <p className="mt-1 text-sm text-charcoal">
                You already have an active daily pass! Proceed directly to Discovery or renew
                anytime below.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <MembershipCountdown expiresAt={ctx.activeMembership.expiresAt} />
              <Link
                href={`/discover?location=${encodeURIComponent(targetLocation)}`}
                className="btn-burgundy"
              >
                Open Discovery
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Single Configurable Daily Membership Package Card */}
      <div className="card-rose mt-8 overflow-hidden">
        <div className="border-b border-[#EFE4E6] bg-burgundy-700 px-6 py-6 text-white sm:px-9">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <div>
              <span className="text-xs font-semibold uppercase tracking-widest text-rosepink-200">
                Daily Membership Package
              </span>
              <h2 className="mt-1 font-serif text-3xl font-bold">
                {settings.membershipDurationHours}-Hour Full Discovery Pass
              </h2>
            </div>
            <div className="text-right">
              <span className="font-serif text-4xl font-bold tabular-nums">
                ₦{settings.dailyMembershipPriceNgn.toLocaleString()}
              </span>
              <span className="block text-xs text-rosepink-200">
                Nigerian Naira (NGN) • One-time pass
              </span>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-9">
          <p className="text-sm font-medium leading-relaxed text-charcoal">
            {settings.paymentDescription}
          </p>
          <p className="mt-2 rounded-2xl bg-warmwhite-subtle p-4 text-xs leading-relaxed text-charcoal-secondary">
            {settings.promotionalText}
          </p>

          <ul className="mt-6 grid gap-3 text-sm text-charcoal sm:grid-cols-2">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-burgundy-700" />
              <span>
                Full {settings.membershipDurationHours} hours of access from exact payment
                verification
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-burgundy-700" />
              <span>Browse all approved member photographs &amp; biographies</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-burgundy-700" />
              <span>Filter by Akwa Ibom towns, age range, and shared interests</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-burgundy-700" />
              <span>Zero recurring auto-billing — renew only when you choose</span>
            </li>
          </ul>

          <div className="mt-8">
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

          <div className="mt-7 border-t border-[#EFE4E6] pt-5">
            <p className="text-center text-xs font-medium text-charcoal-secondary">
              Secured by <strong>Paystack</strong> • Server-Verified NGN Transactions
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-4 text-xs text-charcoal-muted">
              <span className="inline-flex items-center gap-1">
                <CreditCard className="h-3.5 w-3.5 text-burgundy-700" /> Debit Cards (Verve / Visa / Mastercard)
              </span>
              <span className="inline-flex items-center gap-1">
                <Building2 className="h-3.5 w-3.5 text-burgundy-700" /> Instant Bank Transfer
              </span>
              <span className="inline-flex items-center gap-1">
                <Smartphone className="h-3.5 w-3.5 text-burgundy-700" /> USSD &amp; Mobile Money
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-burgundy-700" /> Instant Activation
              </span>
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5 text-burgundy-700" /> Anti-Duplicate Protection
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
