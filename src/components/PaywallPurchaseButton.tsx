'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CreditCard, Lock } from '@/components/PremiumIcons';

interface PaywallPurchaseButtonProps {
  isSignedIn: boolean;
  isCustomer: boolean;
  emailVerified: boolean;
  ageVerified: boolean;
  membershipAvailable: boolean;
  priceNgn: number;
  hasActivePass: boolean;
}

export function PaywallPurchaseButton({
  isSignedIn,
  isCustomer,
  emailVerified,
  ageVerified,
  membershipAvailable,
  priceNgn,
  hasActivePass,
}: PaywallPurchaseButtonProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!membershipAvailable) {
    return (
      <div className="rounded-2xl border border-amber-400/35 bg-amber-950/45 p-4 text-center text-xs leading-relaxed text-amber-100">
        Daily membership purchases are temporarily paused by the administrator. Please check back
        shortly.
      </div>
    );
  }

  if (!isSignedIn) {
    return (
      <div className="space-y-2.5">
        <Link
          id="paywall-primary-stage-action"
          href="/register"
          className="btn-burgundy w-full py-3 text-xs sm:py-3.5 sm:text-sm"
        >
          <Lock className="h-4 w-4 shrink-0" />
          <span>Sign Up to Unlock — ₦{priceNgn.toLocaleString()}</span>
        </Link>
        <p className="text-center text-xs text-[#FFD4E0]/80">
          Already registered?{' '}
          <Link
            href="/login?next=/membership/paywall"
            className="font-semibold text-white underline"
          >
            Sign in to continue
          </Link>
        </p>
      </div>
    );
  }

  if (!isCustomer) {
    return (
      <div className="rounded-2xl border border-white/15 bg-black/25 p-3.5 text-center text-xs leading-relaxed text-[#FFD4E0]/85">
        You are signed in with a staff/member account.{' '}
        <Link
          id="paywall-primary-stage-action"
          href="/discover"
          className="font-semibold text-white underline"
        >
          Open Approved Roses →
        </Link>
      </div>
    );
  }

  if (!emailVerified) {
    return (
      <Link
        id="paywall-primary-stage-action"
        href="/verify-email"
        className="btn-burgundy w-full py-3 text-xs sm:py-3.5 sm:text-sm"
      >
        Verify Email to Continue
      </Link>
    );
  }

  if (!ageVerified) {
    return (
      <Link
        id="paywall-primary-stage-action"
        href="/account"
        className="btn-burgundy w-full py-3 text-xs sm:py-3.5 sm:text-sm"
      >
        Confirm 18+ Age to Continue
      </Link>
    );
  }

  const handleCheckout = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/payments/initialize', { method: 'POST' });
      const data = (await res.json()) as {
        ok?: boolean;
        authorizationUrl?: string;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.authorizationUrl) {
        setError(data.error || 'Could not initialize Paystack checkout.');
        setLoading(false);
        return;
      }
      window.location.href = data.authorizationUrl;
    } catch {
      setError('Network error connecting to payment server.');
      setLoading(false);
    }
  };

  return (
    <div className="space-y-3">
      {error && (
        <div className="rounded-2xl border border-rose-400/35 bg-rose-950/55 px-4 py-3 text-xs leading-relaxed text-rose-100">
          {error}
        </div>
      )}
      <button
        id="paywall-primary-stage-action"
        type="button"
        onClick={handleCheckout}
        disabled={loading}
        className="btn-burgundy w-full py-3 text-xs font-semibold sm:py-4 sm:text-sm"
      >
        <CreditCard className="h-4 w-4 shrink-0" />
        <span>
          {loading
            ? 'Opening Checkout...'
            : hasActivePass
              ? `Renew 24h Pass — ₦${priceNgn.toLocaleString()}`
              : `Unlock 24h Pass — ₦${priceNgn.toLocaleString()}`}
        </span>
      </button>
    </div>
  );
}
