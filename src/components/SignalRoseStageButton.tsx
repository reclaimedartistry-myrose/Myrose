'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

interface SignalRoseStageButtonProps {
  href?: string;
  targetActionSelector?: string;
  ariaLabel: string;
  size?: 'sm' | 'md';
}

const COMPACT_WAVE_DELAYS = ['0s', '1.05s', '2.1s'];

export function SignalRoseStageButton({
  href,
  targetActionSelector,
  ariaLabel,
  size = 'md',
}: SignalRoseStageButtonProps) {
  const router = useRouter();
  const [burstKey, setBurstKey] = useState(0);

  const handleClick = () => {
    setBurstKey((k) => k + 1);
    if (href) {
      router.push(href);
      return;
    }
    if (targetActionSelector && typeof document !== 'undefined') {
      const target = document.querySelector<HTMLElement>(targetActionSelector);
      if (target) {
        target.click();
        return;
      }
    }
  };

  const sizeClasses =
    size === 'sm' ? 'h-16 w-16 sm:h-24 sm:w-24' : 'h-20 w-20 sm:h-28 sm:w-28';

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={ariaLabel}
      className="group relative mx-auto flex cursor-pointer items-center justify-center rounded-full p-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F43F6E]"
    >
      <span aria-hidden="true" className="rose-signal-core pointer-events-none absolute -inset-3" />
      {COMPACT_WAVE_DELAYS.map((delay) => (
        <span
          key={delay}
          aria-hidden="true"
          className="rose-signal-wave pointer-events-none absolute inset-2"
          style={{ animationDelay: delay }}
        />
      ))}
      {burstKey > 0 && (
        <span
          key={`stage-burst-${burstKey}`}
          aria-hidden="true"
          className="rose-signal-burst pointer-events-none absolute inset-2"
        />
      )}
      <div className={`animate-rose-heartbeat relative z-10 ${sizeClasses}`}>
        <img
          src="/images/center-rose.webp?v=3"
          alt="My Rose"
          draggable={false}
          className="h-full w-full object-contain drop-shadow-[0_14px_30px_rgba(225,29,72,0.52)] transition-transform duration-200 group-hover:scale-105 group-active:scale-95"
        />
      </div>
    </button>
  );
}
