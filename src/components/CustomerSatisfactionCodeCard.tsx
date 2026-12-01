'use client';

import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  ShieldCheck,
} from '@/components/PremiumIcons';

interface CustomerSatisfactionCodeCardProps {
  code?: string | null;
  roseNickname: string;
  bookingStatus: string;
  customerSatisfied?: boolean;
  meetupVerifiedAt?: string | null;
}

export function CustomerSatisfactionCodeCard({
  code,
  roseNickname,
  bookingStatus,
  customerSatisfied,
  meetupVerifiedAt,
}: CustomerSatisfactionCodeCardProps) {
  const [revealed, setRevealed] = useState(true);
  const [copied, setCopied] = useState(false);

  if (bookingStatus === 'completed' || customerSatisfied) {
    return (
      <div className="mt-4 rounded-2xl border border-emerald-400/40 bg-emerald-950/55 p-3.5 sm:p-4">
        <div className="flex items-start gap-2.5">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" />
          <div className="min-w-0">
            <p className="text-xs font-bold text-emerald-200 sm:text-sm">
              Successful Meet-Up &amp; Satisfaction Verified
            </p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-emerald-100/85">
              Your 6-digit Satisfaction Code was entered by {roseNickname} and verified
              {meetupVerifiedAt
                ? ` on ${new Date(meetupVerifiedAt).toLocaleString('en-NG', {
                    month: 'short',
                    day: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit',
                  })}`
                : ''}
              .
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!code || bookingStatus === 'awaiting_payment' || bookingStatus === 'cancelled') {
    return null;
  }

  const cleanDigits = code.replace(/[^0-9]/g, '');
  const formattedCode =
    cleanDigits.length === 6
      ? `${cleanDigits.slice(0, 3)} ${cleanDigits.slice(3)}`
      : code;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(cleanDigits || code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Ignore clipboard failures on non-HTTPS frames
    }
  };

  return (
    <div className="mt-4 rounded-2xl border border-[#FF85A2]/45 bg-gradient-to-br from-[#52081D]/85 via-[#2C0510]/90 to-[#160208]/95 p-3.5 shadow-[0_12px_30px_rgba(0,0,0,0.45)] sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <KeyRound className="h-4 w-4 shrink-0 text-[#F43F6E]" />
          <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#FDA4BA]">
            Meet-Up &amp; Satisfaction Code
          </span>
        </div>

        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-950/60 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
          <ShieldCheck className="h-3 w-3" />
          Private to You
        </span>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-white/15 bg-black/45 px-3.5 py-2.5">
        <span className="font-mono text-xl font-extrabold tracking-[0.22em] text-white sm:text-2xl">
          {revealed ? formattedCode : '••• •••'}
        </span>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setRevealed((r) => !r)}
            aria-label={revealed ? 'Hide satisfaction code' : 'Show satisfaction code'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-white transition hover:bg-white/20"
          >
            {revealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#FF85A2]/50 bg-[#E11D48] px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-[#F43F6E]"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copy Code</span>
              </>
            )}
          </button>
        </div>
      </div>

      <p className="mt-2.5 text-[11px] leading-relaxed text-[#FFE4EC]/90">
        <strong>How to confirm your meet-up:</strong> Keep this 6-digit code private until you meet
        with <strong>{roseNickname}</strong> and are satisfied. Share it with her only when you are
        happy — she will input it on the site to record a verified{' '}
        <strong>Successful Meet Up</strong>.
      </p>
    </div>
  );
}
