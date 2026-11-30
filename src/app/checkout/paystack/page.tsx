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
    <section className="mx-auto max-w-md px-3 pb-8 pt-4 sm:px-6">
      <div className="velvet-stage rounded-[32px] p-6 sm:p-7">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#FDA4BA]">
              Paystack Checkout
            </p>
            <p className="mt-0.5 font-mono text-[11px] text-[#FFD4E0]/80">Ref: {reference}</p>
          </div>
          <span className="rounded-full border border-amber-300/35 bg-amber-950/50 px-2.5 py-0.5 text-[10px] font-semibold text-amber-200">
            SANDBOX GATEWAY
          </span>
        </div>

        <div className="velvet-card mt-5 rounded-3xl p-5">
          <p className="rounded-2xl border border-white/12 bg-black/25 p-3 text-xs leading-relaxed text-[#FFD4E0]/80">
            Configure <code className="font-mono text-white">PAYSTACK_SECRET_KEY</code> to connect
            live NGN production processing. Authorizing below signs a server settlement verified by{' '}
            <code className="font-mono text-white">/api/payments/verify</code>.
          </p>

          <div className="mt-5">
            <label className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.08em] text-[#FFD4E0]">
              Payment Channel (NGN)
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'card', label: 'Card', icon: CreditCard },
                  { id: 'bank_transfer', label: 'Transfer', icon: Building2 },
                  { id: 'ussd', label: 'USSD', icon: Smartphone },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setChannel(id)}
                  className={`flex flex-col items-center gap-1.5 rounded-2xl border p-3 text-xs font-semibold transition ${
                    channel === id
                      ? 'velvet-pill-active'
                      : 'border-white/18 bg-black/20 text-[#FFD4E0] hover:border-white/40'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="mt-4 rounded-2xl border border-rose-400/35 bg-rose-950/60 px-4 py-3 text-xs text-rose-100">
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
              {processing ? 'Verifying Server Ledger...' : 'Authorize Test NGN Payment'}
            </button>
            <button
              type="button"
              onClick={() => router.push('/membership/paywall')}
              className="btn-outline-rose w-full py-2.5 text-xs"
            >
              Cancel &amp; Return
            </button>
          </div>

          <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-[#FFD4E0]/70">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            Server-side HMAC verification enforced
          </p>
        </div>
      </div>
    </section>
  );
}

export default function PaystackSandboxCheckoutPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-xs text-white/70">Loading...</div>}>
      <PaystackSandboxGatewayContent />
    </Suspense>
  );
}
