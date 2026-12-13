'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ShieldCheck } from '@/components/PremiumIcons';

const CONSENT_STORAGE_KEY = 'myrose_cookie_ads_consent_v1';

const PUBLIC_EDITORIAL_PATHS = new Set([
  '/about',
  '/privacy',
  '/terms',
  '/safety',
  '/contact',
]);

export function CookieConsentBanner() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!PUBLIC_EDITORIAL_PATHS.has(pathname)) {
      setVisible(false);
      return;
    }
    try {
      const saved = window.localStorage.getItem(CONSENT_STORAGE_KEY);
      if (!saved) {
        setVisible(true);
      }
    } catch {
      setVisible(false);
    }
  }, [pathname]);

  if (!visible) return null;

  const saveChoice = (choice: 'accepted_all' | 'essential_only') => {
    try {
      window.localStorage.setItem(
        CONSENT_STORAGE_KEY,
        JSON.stringify({ choice, savedAt: new Date().toISOString() })
      );
    } catch {
      // Ignore storage restrictions
    }
    setVisible(false);
  };

  return (
    <div
      role="region"
      aria-label="Cookie and advertising privacy notice"
      className="fixed bottom-4 left-3 right-3 z-[75] mx-auto max-w-2xl rounded-2xl border border-[#FF85A2]/35 bg-[#16030A]/95 p-4 shadow-[0_18px_50px_rgba(0,0,0,0.85)] backdrop-blur-md sm:left-6 sm:right-6"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 text-xs leading-relaxed text-[#FFE4EC]/90">
          <p className="flex items-center gap-1.5 font-semibold text-white">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#F43F6E]" />
            <span>Cookies, Privacy &amp; Advertising Preferences</span>
          </p>
          <p className="mt-1 text-[11px] text-[#FFD4E0]/85">
            We use essential security cookies and, on public informational pages, third-party
            analytics and advertising cookies (including Google AdSense) in accordance with our{' '}
            <Link href="/privacy" className="font-semibold text-[#FDA4BA] underline">
              Privacy &amp; Cookie Policy
            </Link>
            .
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => saveChoice('essential_only')}
            className="rounded-full border border-white/20 bg-white/5 px-3.5 py-2 text-[11px] font-semibold text-[#FFD4E0] transition hover:bg-white/15"
          >
            Essential Only
          </button>
          <button
            type="button"
            onClick={() => saveChoice('accepted_all')}
            className="rounded-full bg-[#E11D48] px-4 py-2 text-[11px] font-semibold text-white transition hover:bg-[#F43F6E]"
          >
            Accept
          </button>
        </div>
      </div>
    </div>
  );
}
