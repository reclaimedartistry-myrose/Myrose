'use client';

import Link from 'next/link';
import { WifiOff, RefreshCw } from '@/components/PremiumIcons';

export default function OfflinePage() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center justify-center px-6 py-24 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-burgundy-50 text-burgundy-700">
        <WifiOff className="h-8 w-8" />
      </div>
      <h1 className="mt-6 text-3xl font-bold text-charcoal">
        You&apos;re Currently Offline
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-charcoal-secondary">
        MY ROSE requires an active internet connection to verify daily access passes and display
        live member profiles. Please reconnect and try again.
      </p>
      <div className="mt-8 flex items-center gap-3">
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="btn-burgundy"
        >
          <RefreshCw className="h-4 w-4" />
          Retry Connection
        </button>
        <Link href="/" className="btn-outline-rose">
          Return Home
        </Link>
      </div>
    </div>
  );
}
