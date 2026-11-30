'use client';

import { useEffect, useState } from 'react';
import { Clock } from '@/components/PremiumIcons';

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
      <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#FF85A2]/25 bg-[#380816] px-3 py-1 text-xs font-medium text-[#FDA4BA]">
        <Clock className="h-3.5 w-3.5 shrink-0" />
        Pass Expired
      </span>
    );
  }

  if (compact) {
    return (
      <span
        className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#FF85A2]/30 bg-[#4A0B1D]/80 px-2.5 py-1 text-[11px] font-semibold tabular-nums text-[#FFE4EC] sm:px-3"
        title="Remaining 24-hour discovery access"
      >
        <Clock className="h-3 w-3 shrink-0 text-[#F43F6E]" />
        {pad(hours)}:{pad(minutes)}:{pad(seconds)}
      </span>
    );
  }

  return (
    <div className="inline-flex max-w-full items-center gap-2.5 rounded-2xl border border-[#FF85A2]/28 bg-[#2E0713]/85 px-3.5 py-2.5 sm:gap-3 sm:px-4">
      <Clock className="h-4 w-4 shrink-0 text-[#F43F6E]" />
      <div className="min-w-0 text-left">
        <div className="whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.12em] text-[#E2BEC8]">
          24h Access Remaining
        </div>
        <div className="whitespace-nowrap text-sm font-semibold tabular-nums text-white sm:text-base">
          {pad(hours)}h : {pad(minutes)}m : {pad(seconds)}s
        </div>
      </div>
    </div>
  );
}
