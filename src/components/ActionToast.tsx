'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { AlertCircle, Ban, CheckCircle2, ShieldCheck, X } from '@/components/PremiumIcons';

export type ActionToastTone = 'success' | 'warning' | 'danger' | 'info';

export interface ActionToastPayload {
  tone?: ActionToastTone;
  title: string;
  detail?: string;
  durationMs?: number;
}

interface ActiveToastItem extends ActionToastPayload {
  id: string;
  tone: ActionToastTone;
}

const TOAST_EVENT_NAME = 'myrose:toast';

const FLASH_TOAST_PRESETS: Record<string, ActionToastPayload> = {
  logged_in: {
    tone: 'success',
    title: 'Logged in successfully',
    detail: 'Welcome back to MY ROSE.',
  },
  admin_logged_in: {
    tone: 'success',
    title: 'Administrator logged in successfully',
    detail: 'Moderation console unlocked.',
  },
  google_logged_in: {
    tone: 'success',
    title: 'Signed in with Google successfully',
    detail: 'Your verified account is ready.',
  },
  registered: {
    tone: 'success',
    title: 'Account created & logged in successfully',
    detail: 'Welcome to MY ROSE.',
  },
  member_registered: {
    tone: 'success',
    title: 'Rose Member account registered successfully',
    detail: 'Complete your verification profile below.',
  },
  email_verified: {
    tone: 'success',
    title: 'Email verified & logged in successfully',
    detail: 'Your account is now active.',
  },
  logged_out: {
    tone: 'info',
    title: 'Signed out successfully',
    detail: 'Your session has been securely closed.',
  },
  pass_activated: {
    tone: 'success',
    title: '24-Hour Discovery Pass activated',
    detail: 'Full verified Rose discovery is now unlocked.',
  },
  booking_confirmed: {
    tone: 'success',
    title: 'Booking confirmed successfully',
    detail: 'Your private 6-digit Meet-Up Code is ready.',
  },
  application_submitted: {
    tone: 'success',
    title: 'Application submitted for review',
    detail: 'Our curation team will review your profile promptly.',
  },
  profile_saved: {
    tone: 'success',
    title: 'Approved profile updated successfully',
    detail: 'Your live member profile reflects your latest changes.',
  },
};

export function showActionToast(payload: ActionToastPayload) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<ActionToastPayload>(TOAST_EVENT_NAME, { detail: payload }));
}

function FlashQueryToastWatcher({ onFlash }: { onFlash: (payload: ActionToastPayload) => void }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    const code = searchParams.get('toast');
    if (!code) return;
    const preset = FLASH_TOAST_PRESETS[code];
    if (preset) {
      onFlash(preset);
    }
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('toast');
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    }
  }, [pathname, searchParams, onFlash]);

  return null;
}

export function ActionToastViewport() {
  const [items, setItems] = useState<ActiveToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (payload: ActionToastPayload) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const tone: ActionToastTone = payload.tone || 'success';
      const duration = payload.durationMs ?? 4800;

      setItems((prev) => {
        const deduplicated = prev.filter((item) => item.title !== payload.title);
        return [...deduplicated.slice(-2), { ...payload, id, tone }];
      });

      window.setTimeout(() => {
        dismiss(id);
      }, duration);
    },
    [dismiss]
  );

  useEffect(() => {
    const handler = (event: Event) => {
      const custom = event as CustomEvent<ActionToastPayload>;
      if (custom.detail?.title) {
        pushToast(custom.detail);
      }
    };
    window.addEventListener(TOAST_EVENT_NAME, handler);
    return () => window.removeEventListener(TOAST_EVENT_NAME, handler);
  }, [pushToast]);

  return (
    <>
      <Suspense fallback={null}>
        <FlashQueryToastWatcher onFlash={pushToast} />
      </Suspense>

      {items.length > 0 && (
        <div
          aria-live="polite"
          role="status"
          className="pointer-events-none fixed inset-x-0 top-3 z-[240] flex flex-col items-center gap-2 px-3 sm:top-4"
        >
          {items.map((toast) => {
            const toneStyles =
              toast.tone === 'success'
                ? 'border-emerald-400/50 bg-[#07261B]/95 text-emerald-50 shadow-[0_16px_42px_rgba(0,0,0,0.68),0_0_24px_rgba(16,185,129,0.22)]'
                : toast.tone === 'danger'
                  ? 'border-rose-400/55 bg-[#310814]/95 text-rose-50 shadow-[0_16px_42px_rgba(0,0,0,0.68),0_0_24px_rgba(244,63,110,0.25)]'
                  : toast.tone === 'warning'
                    ? 'border-amber-400/55 bg-[#2B1B05]/95 text-amber-50 shadow-[0_16px_42px_rgba(0,0,0,0.68),0_0_24px_rgba(245,158,11,0.22)]'
                    : 'border-[#FDA4BA]/45 bg-[#20060F]/95 text-[#FFF5F7] shadow-[0_16px_42px_rgba(0,0,0,0.68)]';

            const Icon =
              toast.tone === 'success'
                ? CheckCircle2
                : toast.tone === 'danger'
                  ? Ban
                  : toast.tone === 'warning'
                    ? AlertCircle
                    : ShieldCheck;

            const iconColor =
              toast.tone === 'success'
                ? 'text-emerald-300'
                : toast.tone === 'danger'
                  ? 'text-rose-300'
                  : toast.tone === 'warning'
                    ? 'text-amber-300'
                    : 'text-[#FDA4BA]';

            return (
              <div
                key={toast.id}
                className={`pointer-events-auto flex w-full max-w-[calc(100vw-1.5rem)] items-start justify-between gap-3 rounded-2xl border px-4 py-3 backdrop-blur-xl transition-all duration-200 sm:max-w-md ${toneStyles}`}
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`} />
                  <div className="min-w-0">
                    <p className="text-xs font-bold leading-snug sm:text-sm">{toast.title}</p>
                    {toast.detail && (
                      <p className="mt-0.5 break-words text-[11px] leading-relaxed opacity-85 sm:text-xs">
                        {toast.detail}
                      </p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => dismiss(toast.id)}
                  aria-label="Dismiss notification"
                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-white/15 bg-black/25 text-white/80 transition hover:bg-black/45 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
