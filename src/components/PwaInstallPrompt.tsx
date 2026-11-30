'use client';

import { useEffect, useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function PwaInstallPrompt() {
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
    <div className="fixed bottom-20 left-4 right-4 z-40 mx-auto max-w-md md:bottom-6 md:left-auto md:right-6">
      <div className="rounded-2xl border border-burgundy-200 bg-white p-4 shadow-rose-lg">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/icons/icon-192.png"
              alt="My Rose App"
              className="h-11 w-11 rounded-xl object-cover shadow-sm"
            />
            <div>
              <p className="text-sm font-semibold text-charcoal">Install MY ROSE App</p>
              <p className="text-xs text-charcoal-secondary">
                Add to your home screen for instant, discreet standalone access.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dismiss install banner"
            className="rounded-lg p-1 text-charcoal-muted hover:bg-warmwhite-subtle hover:text-charcoal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {showIosGuide ? (
          <div className="mt-3 rounded-xl bg-warmwhite-subtle p-3 text-xs text-charcoal-secondary">
            Tap the Safari <strong>Share</strong> icon below, then select{' '}
            <strong>&ldquo;Add to Home Screen&rdquo;</strong> to install My Rose.
          </div>
        ) : (
          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={handleInstall}
              className="inline-flex items-center gap-1.5 rounded-full bg-burgundy-700 px-4 py-2 text-xs font-semibold text-white hover:bg-burgundy-800"
            >
              {isIos ? <Smartphone className="h-3.5 w-3.5" /> : <Download className="h-3.5 w-3.5" />}
              Install to Home Screen
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
