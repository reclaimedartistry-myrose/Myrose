'use client';

import { useEffect, useState } from 'react';
import { Clock } from '@/components/PremiumIcons';
import { getLiveRoseAvailability } from '@/lib/booking-pricing';

interface RoseAvailabilityBadgeProps {
  availabilityStatus?: string | null;
  bookedHours?: number | null;
  bookedAt?: string | null;
  bookedUntil?: string | null;
  compact?: boolean;
  showBookedTimestamp?: boolean;
}

export function RoseAvailabilityBadge({
  availabilityStatus,
  bookedHours,
  bookedAt,
  bookedUntil,
  compact = false,
  showBookedTimestamp = false,
}: RoseAvailabilityBadgeProps) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30_000);
    return () => window.clearInterval(id);
  }, [availabilityStatus, bookedUntil]);

  const live = getLiveRoseAvailability(
    { availabilityStatus, bookedHours, bookedAt, bookedUntil },
    nowMs
  );

  if (live.isAvailable) {
    return (
      <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-950/65 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-200 sm:text-[11px]">
        <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
        <span className="truncate">Available</span>
      </span>
    );
  }

  let timestampNote = '';
  if (showBookedTimestamp && live.bookedAt) {
    try {
      const timeStr = new Date(live.bookedAt).toLocaleTimeString([], {
        hour: 'numeric',
        minute: '2-digit',
      });
      timestampNote = ` • Booked at ${timeStr}${
        live.bookedHours
          ? ` for ${live.bookedHours} ${live.bookedHours === 1 ? 'hr' : 'hrs'}`
          : ''
      }`;
    } catch {
      timestampNote = '';
    }
  }

  return (
    <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-amber-400/45 bg-amber-950/75 px-2.5 py-0.5 text-[10px] font-semibold text-amber-200 sm:text-[11px]">
      <Clock className="h-3 w-3 shrink-0 text-amber-300" />
      <span className="truncate">
        {compact ? live.compactLabel : live.statusLabel}
        {timestampNote}
      </span>
    </span>
  );
}
