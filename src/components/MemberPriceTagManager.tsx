'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle2, Coins, Percent } from '@/components/PremiumIcons';
import { getAllBookingOptionBreakdowns } from '@/lib/booking-pricing';

interface MemberPriceTagManagerProps {
  initialPriceTagNgn: number;
  isApproved: boolean;
}

const PRESET_PRICES = [35000, 50000, 60000, 75000, 100000, 150000];

export function MemberPriceTagManager({
  initialPriceTagNgn,
  isApproved,
}: MemberPriceTagManagerProps) {
  const router = useRouter();
  const [priceInput, setPriceInput] = useState(String(initialPriceTagNgn || 50000));
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const numericPrice = Math.max(
    1000,
    Math.round(Number(priceInput.replace(/[^0-9.]/g, '')) || 50000)
  );
  const tiers = getAllBookingOptionBreakdowns(numericPrice);
  const siteTier = tiers[0];

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setFeedback(null);

    try {
      const res = await fetch('/api/member/price-tag', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ priceTagNgn: numericPrice }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        priceTagNgn?: number;
        notice?: string;
      };
      setSaving(false);

      if (!res.ok || !data.ok) {
        setError(data.error || 'Unable to save price tag.');
        return;
      }

      setPriceInput(String(data.priceTagNgn || numericPrice));
      setFeedback(
        data.notice ||
          'Price tag saved. Remember: 10% of the money belongs to MY ROSE (the company).'
      );
      router.refresh();
    } catch {
      setSaving(false);
      setError('Connection error while saving your price tag.');
    }
  };

  return (
    <div className="velvet-stage rounded-3xl p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#FDA4BA]">
            <Coins className="h-3.5 w-3.5 text-[#F43F6E]" />
            Your Booking Price Tag
          </span>
          <h3 className="mt-0.5 text-lg font-bold text-white sm:text-xl">
            Set Your Companionship Rate (NGN)
          </h3>
        </div>

        <span className="rounded-full border border-white/20 bg-black/30 px-3 py-1 text-xs font-semibold text-white">
          Listed: ₦{numericPrice.toLocaleString()}
        </span>
      </div>

      {/* Explicit 10% Company Share Notice */}
      <div className="mt-4 rounded-2xl border border-amber-300/35 bg-amber-950/45 p-3.5 text-xs leading-relaxed text-amber-100">
        <div className="flex items-center gap-1.5 font-semibold text-amber-200">
          <Percent className="h-3.5 w-3.5 shrink-0 text-amber-300" />
          10% Company Commission Policy
        </div>
        <p className="mt-1">
          Please note that <strong>10% of the money belongs to the company (MY ROSE)</strong>, and{' '}
          <strong>90% belongs to you</strong>. On a <strong>₦{numericPrice.toLocaleString()}</strong>{' '}
          site booking, <strong>₦{siteTier.companyCommissionNgn.toLocaleString()} (10%)</strong>{' '}
          belongs to MY ROSE and{' '}
          <strong>₦{siteTier.roseEarningsNgn.toLocaleString()} (90%)</strong> belongs to you.
        </p>
      </div>

      <form onSubmit={handleSave} className="mt-4 space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#FFD4E0]">
            Enter Your Exact Profile Price Tag (₦ NGN)
          </label>
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#FDA4BA]">
                ₦
              </span>
              <input
                type="number"
                min={1000}
                step={500}
                required
                value={priceInput}
                onChange={(e) => setPriceInput(e.target.value)}
                className="input-rose pl-9 text-base font-semibold tabular-nums"
                placeholder="50000"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="btn-burgundy shrink-0 px-6 py-3 text-xs sm:text-sm"
            >
              {saving ? 'Saving...' : 'Save Price Tag'}
            </button>
          </div>

          {/* Quick Presets */}
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {PRESET_PRICES.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setPriceInput(String(preset))}
                className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                  numericPrice === preset
                    ? 'border-white/55 bg-[#E11D48] text-white'
                    : 'border-white/18 bg-black/25 text-[#FFD4E0] hover:border-white/40'
                }`}
              >
                ₦{preset.toLocaleString()}
              </button>
            ))}
          </div>
        </div>

        {/* Live 3-Option Customer Pricing Preview */}
        <div className="rounded-2xl border border-white/14 bg-black/30 p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#FDA4BA]">
            How Customers See Your Price Options
          </p>
          <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
            {tiers.map((t) => (
              <div
                key={t.paymentOption}
                className="rounded-xl border border-white/12 bg-white/[0.04] p-2.5 text-xs"
              >
                <p className="font-semibold text-white">{t.shortBadge}</p>
                <p className="mt-1 text-base font-bold tabular-nums text-white">
                  ₦{t.totalAmountNgn.toLocaleString()}
                </p>
                <p className="mt-1 text-[11px] text-[#FFD4E0]/80">
                  Company 10%: ₦{t.companyCommissionNgn.toLocaleString()}
                </p>
                <p className="text-[11px] font-semibold text-emerald-300">
                  Your 90%: ₦{t.roseEarningsNgn.toLocaleString()}
                </p>
              </div>
            ))}
          </div>
        </div>

        {feedback && (
          <div className="flex items-start gap-2 rounded-2xl border border-emerald-400/35 bg-emerald-950/55 p-3 text-xs text-emerald-100">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
            <span>{feedback}</span>
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2 rounded-2xl border border-rose-400/35 bg-rose-950/60 p-3 text-xs text-rose-100">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
            <span>{error}</span>
          </div>
        )}

        {!isApproved && (
          <p className="text-[11px] text-[#FFD4E0]/75">
            Your price tag is saved now and will go live on Discovery as soon as your profile is
            approved by an administrator.
          </p>
        )}
      </form>
    </div>
  );
}
