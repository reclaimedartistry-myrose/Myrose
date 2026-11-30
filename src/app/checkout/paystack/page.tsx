'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Building2, CreditCard, Lock, Percent, ShieldCheck, Smartphone } from '@/components/PremiumIcons';

function PaystackSandboxGatewayContent() {
  const router = useRouter();
  const sp = useSearchParams();
  const reference = sp.get('reference') || '';
  const token = sp.get('token') || '';
  const kind = sp.get('kind') || 'membership';
  const roseName = sp.get('rose') || '';
  const rawAmount = Number(sp.get('amount') || 3000);
  const amountNgn = Number.isFinite(rawAmount) && rawAmount > 0 ? rawAmount : 3000;

  const [channel, setChannel] = useState<'card' | 'bank_transfer' | 'ussd'>('card');
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const companyCut = Math.round(amountNgn * 0.1);
  const roseShare = amountNgn - companyCut;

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
    <section className="mx-auto max-w-md px-3.5 pb-8 pt-3 sm:px-6">
      <div className="velvet-stage rounded-3xl p-4 sm:rounded-[32px] sm:p-7">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#FDA4BA]">
              {kind === 'booking'
                ? `Rose Booking Checkout${roseName ? ` • ${roseName}` : ''}`
                : 'Paystack Checkout'}
            </p>
            <p className="mt-0.5 truncate font-mono text-[11px] text-[#FFD4E0]/80">
              Ref: {reference}
            </p>
          </div>
          <span className="shrink-0 whitespace-nowrap rounded-full border border-amber-300/35 bg-amber-950/50 px-2.5 py-0.5 text-[10px] font-semibold text-amber-200">
            PAYSTACK
          </span>
        </div>

        <div className="mt-4 rounded-2xl border border-white/14 bg-black/30 p-4 sm:velvet-card sm:mt-5 sm:rounded-3xl sm:p-5">
          {/* Amount & Auto 10% Split Breakdown when Booking */}
          <div className="rounded-xl border border-white/12 bg-black/25 p-3.5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs text-[#FFD4E0]/85">
                {kind === 'booking' ? 'Exact Rose Price Tag' : '24-Hour Discovery Pass'}
              </span>
              <span className="text-xl font-bold tabular-nums text-white">
                ₦{amountNgn.toLocaleString()}
              </span>
            </div>

            {kind === 'booking' && (
              <div className="mt-2.5 space-y-1 border-t border-white/10 pt-2.5 text-[11px] text-[#FFD4E0]/80">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1">
                    <Percent className="h-3 w-3 text-[#F43F6E]" />
                    Auto Company Commission (10%)
                  </span>
                  <span className="font-semibold text-white">₦{companyCut.toLocaleString()}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>{roseName || 'Rose'} Payout Share (90%)</span>
                  <span className="font-semibold text-emerald-300">
                    ₦{roseShare.toLocaleString()}
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="mt-4">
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
                  className={`flex flex-col items-center gap-1.5 rounded-2xl border px-2 py-3 text-xs font-semibold transition ${
                    channel === id
                      ? 'velvet-pill-active'
                      : 'border-white/18 bg-black/20 text-[#FFD4E0] hover:border-white/40'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{label}</span>
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="mt-4 rounded-2xl border border-rose-400/35 bg-rose-950/60 px-3.5 py-2.5 text-xs text-rose-100">
              {error}
            </div>
          )}

          <div className="mt-5 space-y-2.5">
            <button
              type="button"
              onClick={handleAuthorize}
              disabled={processing}
              className="btn-burgundy w-full py-3.5 text-xs sm:text-sm"
            >
              <Lock className="h-4 w-4 shrink-0" />
              <span>
                {processing
                  ? 'Verifying Payment...'
                  : `Authorize ₦${amountNgn.toLocaleString()} Payment`}
              </span>
            </button>
            <button
              type="button"
              onClick={() =>
                router.push(kind === 'booking' ? '/discover' : '/membership/paywall')
              }
              className="btn-outline-rose w-full py-2.5 text-xs"
            >
              Cancel &amp; Return
            </button>
          </div>

          <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-[11px] text-[#FFD4E0]/70">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
            <span>Server-side HMAC verification enforced</span>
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
