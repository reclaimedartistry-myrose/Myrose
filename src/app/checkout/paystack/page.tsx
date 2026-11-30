'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Building2, CreditCard, Lock, ShieldCheck, Smartphone } from 'lucide-react';

function PaystackSandboxGatewayContent() {
  const router = useRouter();
  const sp = useSearchParams();
  const reference = sp.get('reference') || '';
  const token = sp.get('token') || '';

  const [channel, setChannel] = useState<'card' | 'bank_transfer' | 'ussd'>('card');
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAuthorize = async () => {
    setError(null);
    setProcessing(true);
    try {
      const res = await fetch('/api/payments/sandbox-settle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reference, token, channel }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        redirectUrl?: string;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.redirectUrl) {
        setError(data.error || 'Payment settlement failed.');
        setProcessing(false);
        return;
      }
      router.push(data.redirectUrl);
    } catch {
      setError('Network error during gateway authorization.');
      setProcessing(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <div className="overflow-hidden rounded-3xl border border-[#E5D7DA] bg-white shadow-rose-lg">
        <div className="bg-[#011B33] px-6 py-5 text-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-widest text-[#0BA4DB]">
              Paystack Checkout
            </span>
            <span className="rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
              SANDBOX TEST GATEWAY
            </span>
          </div>
          <p className="mt-2 font-mono text-xs text-white/75">Ref: {reference}</p>
        </div>

        <div className="p-6">
          <p className="rounded-xl bg-warmwhite-subtle p-3 text-xs text-charcoal-secondary">
            Configure <code className="font-mono text-burgundy-700">PAYSTACK_SECRET_KEY</code> in{' '}
            <code className="font-mono">.env.local</code> to connect live Paystack production
            processing. In sandbox mode, authorizing below signs a server-side settlement ledger
            verified by <code className="font-mono">/api/payments/verify</code>.
          </p>

          <div className="mt-5">
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
              Select Payment Method (NGN)
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setChannel('card')}
                className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-xs font-semibold ${
                  channel === 'card'
                    ? 'border-burgundy-700 bg-burgundy-50 text-burgundy-700'
                    : 'border-[#E5D7DA] text-charcoal-secondary'
                }`}
              >
                <CreditCard className="h-4 w-4" />
                Card
              </button>
              <button
                type="button"
                onClick={() => setChannel('bank_transfer')}
                className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-xs font-semibold ${
                  channel === 'bank_transfer'
                    ? 'border-burgundy-700 bg-burgundy-50 text-burgundy-700'
                    : 'border-[#E5D7DA] text-charcoal-secondary'
                }`}
              >
                <Building2 className="h-4 w-4" />
                Transfer
              </button>
              <button
                type="button"
                onClick={() => setChannel('ussd')}
                className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-xs font-semibold ${
                  channel === 'ussd'
                    ? 'border-burgundy-700 bg-burgundy-50 text-burgundy-700'
                    : 'border-[#E5D7DA] text-charcoal-secondary'
                }`}
              >
                <Smartphone className="h-4 w-4" />
                USSD
              </button>
            </div>
          </div>

          {error && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
              {error}
            </div>
          )}

          <div className="mt-6 space-y-2.5">
            <button
              type="button"
              onClick={handleAuthorize}
              disabled={processing}
              className="btn-burgundy w-full py-3.5"
            >
              <Lock className="h-4 w-4" />
              {processing ? 'Authorizing & Settling Server Ledger...' : 'Authorize Test NGN Payment'}
            </button>
            <button
              type="button"
              onClick={() => router.push('/membership/paywall')}
              className="btn-outline-rose w-full py-2.5 text-xs"
            >
              Cancel &amp; Return to Paywall
            </button>
          </div>

          <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-charcoal-muted">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            Server-side HMAC verification enforced
          </p>
        </div>
      </div>
    </div>
  );
}

export default function PaystackSandboxCheckoutPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm">Loading checkout...</div>}>
      <PaystackSandboxGatewayContent />
    </Suspense>
  );
}
