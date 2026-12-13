'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle2, Coins, Percent } from '@/components/PremiumIcons';
import {
  clampOvernightPrice,
  clampShortTimePrice,
  computeBookingPricing,
  OVERNIGHT_MAX_NGN,
  OVERNIGHT_MIN_NGN,
  SHORT_TIME_MAX_NGN,
  SHORT_TIME_MIN_NGN,
} from '@/lib/booking-pricing';
import { showActionToast } from '@/components/ActionToast';

interface MemberPriceTagManagerProps {
  initialShortTimePriceNgn: number;
  initialOvernightPriceNgn: number;
  isApproved: boolean;
}

const SHORT_TIME_PRESETS = [20000, 25000, 30000, 35000, 40000];
const OVERNIGHT_PRESETS = [50000, 80000, 100000, 150000, 200000, 300000];

export function MemberPriceTagManager({
  initialShortTimePriceNgn,
  initialOvernightPriceNgn,
  isApproved,
}: MemberPriceTagManagerProps) {
  const router = useRouter();
  const [shortInput, setShortInput] = useState(
    String(clampShortTimePrice(initialShortTimePriceNgn))
  );
  const [overnightInput, setOvernightInput] = useState(
    String(clampOvernightPrice(initialOvernightPriceNgn))
  );
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const rawShort = Math.round(Number(shortInput.replace(/[^0-9.]/g, '')) || 30000);
  const rawOvernight = Math.round(Number(overnightInput.replace(/[^0-9.]/g, '')) || 80000);

  const previewShort = clampShortTimePrice(rawShort);
  const previewOvernight = clampOvernightPrice(rawOvernight);

  const shortSiteTier = computeBookingPricing(previewShort, 'pay_now');
  const overnightSiteTier = computeBookingPricing(previewOvernight, 'pay_now');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);

    if (rawShort < SHORT_TIME_MIN_NGN || rawShort > SHORT_TIME_MAX_NGN) {
      setError(
        `Short Time price must be between ₦${SHORT_TIME_MIN_NGN.toLocaleString()} and ₦${SHORT_TIME_MAX_NGN.toLocaleString()}.`
      );
      return;
    }

    if (rawOvernight < OVERNIGHT_MIN_NGN || rawOvernight > OVERNIGHT_MAX_NGN) {
      setError(
        `Overnight price must be between ₦${OVERNIGHT_MIN_NGN.toLocaleString()} and ₦${OVERNIGHT_MAX_NGN.toLocaleString()}.`
      );
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/member/price-tag', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shortTimePriceNgn: rawShort,
          overnightPriceNgn: rawOvernight,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        pendingAdminApproval?: boolean;
        error?: string;
        shortTimePriceNgn?: number;
        overnightPriceNgn?: number;
        requestedShortTimePriceNgn?: number;
        requestedOvernightPriceNgn?: number;
        notice?: string;
      };
      setSaving(false);

      if (!res.ok || !data.ok) {
        setError(data.error || 'Unable to save companionship rates.');
        return;
      }

      if (!data.pendingAdminApproval) {
        if (data.shortTimePriceNgn) setShortInput(String(data.shortTimePriceNgn));
        if (data.overnightPriceNgn) setOvernightInput(String(data.overnightPriceNgn));
      }
      const noticeText =
        data.notice || 'Your Short Time & Overnight companionship rates have been saved.';
      setFeedback(noticeText);
      showActionToast({
        tone: 'success',
        title: data.pendingAdminApproval
          ? 'Rate update sent for Admin approval'
          : 'Companionship rates saved',
        detail: noticeText,
      });
      router.refresh();
    } catch {
      setSaving(false);
      setError('Connection error while saving your rates.');
    }
  };

  return (
    <div className="velvet-stage rounded-3xl p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#FDA4BA]">
            <Coins className="h-3.5 w-3.5 text-[#F43F6E]" />
            Short Time &amp; Overnight Rates
          </span>
          <h3 className="mt-0.5 text-lg font-bold text-white sm:text-xl">
            Set Your Companionship Prices (NGN)
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-full border border-white/20 bg-black/30 px-2.5 py-1 text-[11px] font-semibold tabular-nums text-white">
            Short: ₦{previewShort.toLocaleString()}
          </span>
          <span className="rounded-full border border-[#FF85A2]/40 bg-black/30 px-2.5 py-1 text-[11px] font-semibold tabular-nums text-[#FFD4E0]">
            Overnight: ₦{previewOvernight.toLocaleString()}
          </span>
        </div>
      </div>

      {/* Explicit 10% Company Share Notice */}
      <div className="mt-4 rounded-2xl border border-amber-300/35 bg-amber-950/45 p-3.5 text-xs leading-relaxed text-amber-100">
        <div className="flex items-center gap-1.5 font-semibold text-amber-200">
          <Percent className="h-3.5 w-3.5 shrink-0 text-amber-300" />
          10% Company Commission Policy
        </div>
        <p className="mt-1">
          <strong>10% belongs to MY ROSE</strong> and <strong>90% belongs to you</strong>. Your
          90% earnings: Short Time{' '}
          <strong>₦{shortSiteTier.roseEarningsNgn.toLocaleString()}</strong> • Overnight{' '}
          <strong>₦{overnightSiteTier.roseEarningsNgn.toLocaleString()}</strong>.
        </p>
      </div>

      <form onSubmit={handleSave} className="mt-4 space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* Short Time Input: 20,000 - 40,000 */}
          <div className="rounded-2xl border border-white/14 bg-black/25 p-3.5">
            <label className="mb-1 block text-xs font-semibold text-white">
              Short Time Rate (₦20,000 – ₦40,000)
            </label>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#FDA4BA]">
                ₦
              </span>
              <input
                type="number"
                min={SHORT_TIME_MIN_NGN}
                max={SHORT_TIME_MAX_NGN}
                step={1000}
                required
                value={shortInput}
                onChange={(e) => setShortInput(e.target.value)}
                className="input-rose pl-8 text-sm font-semibold tabular-nums"
                placeholder="30000"
              />
            </div>

            <div className="mt-2 flex flex-wrap gap-1">
              {SHORT_TIME_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setShortInput(String(preset))}
                  className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold transition ${
                    rawShort === preset
                      ? 'border-white/55 bg-[#E11D48] text-white'
                      : 'border-white/18 bg-black/25 text-[#FFD4E0] hover:border-white/40'
                  }`}
                >
                  ₦{preset.toLocaleString()}
                </button>
              ))}
            </div>
          </div>

          {/* Overnight Input: 50,000 - 300,000 */}
          <div className="rounded-2xl border border-white/14 bg-black/25 p-3.5">
            <label className="mb-1 block text-xs font-semibold text-white">
              Overnight Rate (₦50,000 – ₦300,000)
            </label>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#FDA4BA]">
                ₦
              </span>
              <input
                type="number"
                min={OVERNIGHT_MIN_NGN}
                max={OVERNIGHT_MAX_NGN}
                step={5000}
                required
                value={overnightInput}
                onChange={(e) => setOvernightInput(e.target.value)}
                className="input-rose pl-8 text-sm font-semibold tabular-nums"
                placeholder="80000"
              />
            </div>

            <div className="mt-2 flex flex-wrap gap-1">
              {OVERNIGHT_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setOvernightInput(String(preset))}
                  className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold transition ${
                    rawOvernight === preset
                      ? 'border-white/55 bg-[#E11D48] text-white'
                      : 'border-white/18 bg-black/25 text-[#FFD4E0] hover:border-white/40'
                  }`}
                >
                  ₦{preset.toLocaleString()}
                </button>
              ))}
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="btn-burgundy w-full py-3 text-xs sm:w-auto sm:px-7 sm:text-sm"
        >
          {saving ? 'Saving Rates...' : 'Save Short Time & Overnight Rates'}
        </button>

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
            Your Short Time and Overnight rates are saved now and will go live on Discovery as soon
            as your profile is approved.
          </p>
        )}
      </form>
    </div>
  );
}
