'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CreditCard, Lock } from 'lucide-react';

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
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-center text-sm text-amber-900">
        Daily membership purchases are temporarily paused by the administrator. Please check back
        shortly.
      </div>
    );
  }

  if (!isSignedIn) {
    return (
      <div className="space-y-3">
        <Link
          href="/register"
          className="btn-burgundy w-full py-4 text-base shadow-rose-lg"
        >
          <Lock className="h-4 w-4" />
          Create 18+ Account to Unlock (₦{priceNgn.toLocaleString()})
        </Link>
        <p className="text-center text-xs text-charcoal-secondary">
          Already registered?{' '}
          <Link
            href="/login?next=/membership/paywall"
            className="font-semibold text-burgundy-700 hover:underline"
          >
            Sign in to continue to Paystack
          </Link>
        </p>
      </div>
    );
  }

  if (!isCustomer) {
    return (
      <div className="rounded-2xl bg-warmwhite-subtle p-4 text-center text-xs text-charcoal-secondary">
        You are signed in with a non-customer account. Daily passes apply to Customer accounts.
      </div>
    );
  }

  if (!emailVerified) {
    return (
      <Link href="/verify-email" className="btn-burgundy w-full py-4 text-base">
        Verify Your Email First to Continue
      </Link>
    );
  }

  if (!ageVerified) {
    return (
      <Link href="/account" className="btn-burgundy w-full py-4 text-base">
        Complete 18+ Age Confirmation First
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
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
          {error}
        </div>
      )}
      <button
        type="button"
        onClick={handleCheckout}
        disabled={loading}
        className="btn-burgundy w-full py-4 text-base shadow-rose-lg"
      >
        <CreditCard className="h-5 w-5" />
        {loading
          ? 'Redirecting to Secure Paystack Checkout...'
          : hasActivePass
            ? `Renew 24-Hour Pass — ₦${priceNgn.toLocaleString()}`
            : `Pay ₦${priceNgn.toLocaleString()} with Paystack`}
      </button>
    </div>
  );
}
