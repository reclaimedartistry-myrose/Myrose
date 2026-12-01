'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Download, Smartphone, X } from '@/components/PremiumIcons';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function PwaInstallPrompt() {
  const pathname = usePathname();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIos, setIsIos] = useState(false);
  const [isStandalone, setIsStandalone] = useState(true);
  const [dismissed, setDismissed] = useState(false);
  const [showIosGuide, setShowIosGuide] = useState(false);

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }

    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    setIsStandalone(standalone);

    const ua = window.navigator.userAgent.toLowerCase();
    const ios = /iphone|ipad|ipod/.test(ua);
    setIsIos(ios);

    if (sessionStorage.getItem('myrose_pwa_dismissed') === '1') {
      setDismissed(true);
    }

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  // Never cover the pure Rose home canvas or login screen on mobile
  if (pathname === '/' || pathname === '/login' || pathname === '/register') return null;
  if (isStandalone || dismissed) return null;
  if (!deferredPrompt && !isIos) return null;

  const handleInstall = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setDeferredPrompt(null);
      }
    } else if (isIos) {
      setShowIosGuide(true);
    }
  };

  const handleDismiss = () => {
    sessionStorage.setItem('myrose_pwa_dismissed', '1');
    setDismissed(true);
  };

  return (
    <div className="fixed bottom-20 left-3 right-3 z-30 max-w-xs sm:left-6 sm:right-auto">
      <div className="velvet-card rounded-2xl p-3.5">
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src="/images/center-rose.webp?v=3"
              alt="My Rose App"
              className="h-10 w-10 shrink-0 object-contain drop-shadow-[0_4px_12px_rgba(244,63,110,0.5)]"
            />
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-white">Install MY ROSE</p>
              <p className="text-[11px] leading-snug text-[#E2BEC8]">
                Add to your home screen for quick access.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dismiss install banner"
            className="shrink-0 rounded-full p-1 text-[#A97B89] hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {showIosGuide ? (
          <div className="mt-2.5 rounded-xl bg-black/35 p-2.5 text-[11px] leading-snug text-[#FFE4EC]">
            Tap Safari&apos;s <strong>Share</strong> icon, then choose{' '}
            <strong>&ldquo;Add to Home Screen&rdquo;</strong>.
          </div>
        ) : (
          <div className="mt-2.5 flex justify-end">
            <button
              type="button"
              onClick={handleInstall}
              className="btn-burgundy px-3.5 py-1.5 text-[11px]"
            >
              {isIos ? (
                <Smartphone className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <Download className="h-3.5 w-3.5 shrink-0" />
              )}
              Install
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
