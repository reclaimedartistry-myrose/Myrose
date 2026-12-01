'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle2, Clock } from '@/components/PremiumIcons';
import { getLiveRoseAvailability } from '@/lib/booking-pricing';
import { showActionToast } from '@/components/ActionToast';
import type { RoseAvailabilityStatus } from '@/lib/types';

interface MemberAvailabilityManagerProps {
  initialStatus: RoseAvailabilityStatus;
  initialBookedHours: number | null;
  initialBookedAt: string | null;
  initialBookedUntil: string | null;
}

const HOUR_PRESETS = [1, 2, 3, 4, 6, 12, 24, 48, 72];

export function MemberAvailabilityManager({
  initialStatus,
  initialBookedHours,
  initialBookedAt,
  initialBookedUntil,
}: MemberAvailabilityManagerProps) {
  const router = useRouter();
  const [status, setStatus] = useState<RoseAvailabilityStatus>(initialStatus);
  const [bookedHours, setBookedHours] = useState<number | null>(initialBookedHours);
  const [bookedAt, setBookedAt] = useState<string | null>(initialBookedAt);
  const [bookedUntil, setBookedUntil] = useState<string | null>(initialBookedUntil);
  const [hoursInput, setHoursInput] = useState<string>(String(initialBookedHours || 2));
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setNowMs(Date.now());
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [status, bookedUntil]);

  const live = getLiveRoseAvailability(
    {
      availabilityStatus: status,
      bookedHours,
      bookedAt,
      bookedUntil,
    },
    nowMs
  );

  const applyAvailability = async (nextStatus: RoseAvailabilityStatus, customHours?: number) => {
    setSaving(true);
    setError(null);
    setFeedback(null);

    const targetHours =
      customHours ?? Math.min(720, Math.max(1, Math.round(Number(hoursInput) || 2)));

    try {
      const res = await fetch('/api/member/availability', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: nextStatus,
          hours: nextStatus === 'booked' ? targetHours : undefined,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        availabilityStatus?: RoseAvailabilityStatus;
        bookedHours?: number | null;
        bookedAt?: string | null;
        bookedUntil?: string | null;
        notice?: string;
      };

      setSaving(false);
      if (!res.ok || !data.ok) {
        setError(data.error || 'Unable to update your availability status.');
        return;
      }

      setStatus(data.availabilityStatus || nextStatus);
      setBookedHours(data.bookedHours ?? null);
      setBookedAt(data.bookedAt ?? null);
      setBookedUntil(data.bookedUntil ?? null);
      if (data.bookedHours) {
        setHoursInput(String(data.bookedHours));
      }
      setNowMs(Date.now());
      const msg = data.notice || 'Availability updated.';
      setFeedback(msg);
      showActionToast({
        tone: (data.availabilityStatus || nextStatus) === 'available' ? 'success' : 'warning',
        title:
          (data.availabilityStatus || nextStatus) === 'available'
            ? 'Status set to Available'
            : `Status set to Booked (${data.bookedHours || targetHours}h)`,
        detail: msg,
      });
      router.refresh();
    } catch {
      setSaving(false);
      setError('Connection error while updating your availability.');
    }
  };

  const formattedBookedAt = live.bookedAt
    ? new Date(live.bookedAt).toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
    : null;

  const formattedAvailableAt = live.bookedUntil
    ? new Date(live.bookedUntil).toLocaleTimeString([], {
        hour: 'numeric',
        minute: '2-digit',
      })
    : null;

  const exactHoursLeft = Math.floor(live.remainingMinutesTotal / 60);
  const exactMinsLeft = live.remainingMinutesTotal % 60;

  return (
    <div className="velvet-stage rounded-3xl p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#FDA4BA]">
            <Clock className="h-3.5 w-3.5 text-[#F43F6E]" />
            Live Availability &amp; Booked Timer
          </span>
          <h3 className="mt-0.5 text-lg font-bold text-white sm:text-xl">
            Choose Available or Booked Status
          </h3>
        </div>

        {/* Exact Live Badge Customers Currently See */}
        {live.isAvailable ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/45 bg-emerald-950/75 px-3 py-1 text-xs font-semibold text-emerald-200">
            <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
            Available
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/45 bg-amber-950/80 px-3 py-1 text-xs font-semibold text-amber-200">
            <Clock className="h-3.5 w-3.5 shrink-0 text-amber-300" />
            <span>{live.statusLabel}</span>
          </span>
        )}
      </div>

      {/* Active Booked Timestamp Summary Banner */}
      {!live.isAvailable && (
        <div className="mt-3.5 rounded-2xl border border-amber-400/35 bg-amber-950/45 p-3.5 text-xs text-amber-100">
          <p className="font-semibold text-amber-200">
            Customer Display: &ldquo;{live.statusLabel}&rdquo;
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-amber-100/90">
            Booked for{' '}
            <strong>
              {live.bookedHours} {live.bookedHours === 1 ? 'hour' : 'hours'}
            </strong>
            {formattedBookedAt ? ` • Timestamp: ${formattedBookedAt}` : ''}
            {formattedAvailableAt ? ` • Auto-available at ${formattedAvailableAt}` : ''} (
            {exactHoursLeft > 0 ? `${exactHoursLeft}h ` : ''}
            {exactMinsLeft}m remaining).
          </p>
        </div>
      )}

      {/* Primary Toggle: Available Now vs Set Booked Duration */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button
          type="button"
          disabled={saving}
          onClick={() => applyAvailability('available')}
          className={`flex items-center justify-between gap-2 rounded-2xl border p-3.5 text-left transition ${
            live.isAvailable
              ? 'border-emerald-400/65 bg-emerald-950/55 text-white shadow-[0_8px_24px_rgba(16,185,129,0.2)]'
              : 'border-white/15 bg-black/30 text-[#FFD4E0] hover:border-emerald-400/45 hover:text-white'
          }`}
        >
          <div>
            <p className="text-sm font-bold text-white">Available Now</p>
            <p className="mt-0.5 text-[11px] text-[#FFD4E0]/80">
              Open for Short Time or Overnight bookings
            </p>
          </div>
          <span
            className={`h-3 w-3 shrink-0 rounded-full ${
              live.isAvailable ? 'bg-emerald-400' : 'bg-white/25'
            }`}
          />
        </button>

        <div
          className={`rounded-2xl border p-3.5 ${
            !live.isAvailable
              ? 'border-amber-400/65 bg-amber-950/40'
              : 'border-white/15 bg-black/30'
          }`}
        >
          <p className="text-sm font-bold text-white">Booked / Not Available</p>
          <p className="mt-0.5 text-[11px] text-[#FFD4E0]/80">
            Select how many hours you are booked for:
          </p>

          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {HOUR_PRESETS.map((hrs) => {
              const active = !live.isAvailable && live.bookedHours === hrs;
              return (
                <button
                  key={hrs}
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    setHoursInput(String(hrs));
                    applyAvailability('booked', hrs);
                  }}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                    active
                      ? 'border-amber-300 bg-amber-500/30 text-white'
                      : 'border-white/18 bg-black/35 text-[#FFD4E0] hover:border-amber-300/50 hover:text-white'
                  }`}
                >
                  {hrs} {hrs === 1 ? 'hr' : 'hrs'}
                </button>
              );
            })}
          </div>

          <div className="mt-2.5 flex items-center gap-2">
            <input
              type="number"
              min={1}
              max={720}
              value={hoursInput}
              onChange={(e) => setHoursInput(e.target.value)}
              className="input-rose w-24 py-2 text-xs font-semibold tabular-nums"
              placeholder="Hours"
            />
            <button
              type="button"
              disabled={saving}
              onClick={() => applyAvailability('booked')}
              className="btn-burgundy flex-1 py-2 text-xs"
            >
              {saving ? 'Updating...' : `Set Booked (${Math.max(1, Math.round(Number(hoursInput) || 2))}h)`}
            </button>
          </div>
        </div>
      </div>

      {feedback && (
        <div className="mt-3.5 flex items-start gap-2 rounded-2xl border border-emerald-400/35 bg-emerald-950/55 p-3 text-xs text-emerald-100">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
          <span>{feedback}</span>
        </div>
      )}

      {error && (
        <div className="mt-3.5 flex items-start gap-2 rounded-2xl border border-rose-400/35 bg-rose-950/60 p-3 text-xs text-rose-100">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
