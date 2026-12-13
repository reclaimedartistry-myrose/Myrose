'use client';

import Script from 'next/script';
import { usePathname } from 'next/navigation';

/**
 * Strictly enforces Google AdSense Publisher Placement & Content Policies:
 * - AdSense is ONLY loaded on public, crawlable, content-rich editorial pages.
 * - NEVER loaded on login, registration, checkout, error, empty, or gated 18+ member screens.
 */
const ADSENSE_ELIGIBLE_PUBLIC_PATHS = new Set([
  '/about',
  '/safety',
  '/privacy',
  '/terms',
  '/contact',
]);

export function GoogleAdsenseGuard() {
  const pathname = usePathname();
  const rawClient = process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID?.trim() || '';
  const clientId = rawClient.startsWith('pub-') ? `ca-${rawClient}` : rawClient;

  if (!clientId.startsWith('ca-pub-')) {
    return null;
  }

  if (!ADSENSE_ELIGIBLE_PUBLIC_PATHS.has(pathname)) {
    return null;
  }

  return (
    <Script
      id="myrose-adsense-loader"
      async
      strategy="afterInteractive"
      crossOrigin="anonymous"
      src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
        clientId
      )}`}
    />
  );
}
