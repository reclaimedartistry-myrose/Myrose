'use client';

import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';

interface MembershipCountdownProps {
  expiresAt: string;
  compact?: boolean;
  onExpired?: () => void;
}

export function MembershipCountdown({
  expiresAt,
  compact = false,
  onExpired,
}: MembershipCountdownProps) {
  const [remainingSec, setRemainingSec] = useState<number>(() => {
    const diff = Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000);
    return Math.max(0, diff);
  });

  useEffect(() => {
    const update = () => {
      const diff = Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000);
      if (diff <= 0) {
        setRemainingSec(0);
        onExpired?.();
      } else {
        setRemainingSec(diff);
      }
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [expiresAt, onExpired]);

  const hours = Math.floor(remainingSec / 3600);
  const minutes = Math.floor((remainingSec % 3600) / 60);
  const seconds = remainingSec % 60;

  const pad = (n: number) => String(n).padStart(2, '0');

  if (remainingSec <= 0) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-burgundy-50 px-3 py-1 text-xs font-medium text-burgundy-700">
        <Clock className="h-3.5 w-3.5" />
        Pass Expired
      </span>
    );
  }

  if (compact) {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full border border-burgundy-200 bg-burgundy-50 px-3 py-1 text-xs font-semibold tabular-nums text-burgundy-700"
        title="Remaining 24-hour discovery access"
      >
        <Clock className="h-3.5 w-3.5 text-burgundy-700" />
        {pad(hours)}h : {pad(minutes)}m : {pad(seconds)}s
      </span>
    );
  }

  return (
    <div className="inline-flex items-center gap-3 rounded-2xl border border-burgundy-200 bg-burgundy-50/80 px-4 py-2.5">
      <Clock className="h-4 w-4 text-burgundy-700" />
      <div className="text-left">
        <div className="text-[11px] uppercase tracking-wider text-charcoal-secondary">
          Active Pass Remaining
        </div>
        <div className="text-base font-bold tabular-nums text-burgundy-700">
          {pad(hours)}h : {pad(minutes)}m : {pad(seconds)}s
        </div>
      </div>
    </div>
  );
}
