'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, Loader2 } from '@/components/PremiumIcons';

function GoogleCallbackReceiver() {
  const sp = useSearchParams();
  const nextPath = sp.get('next') || '/';
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const hash = window.location.hash.startsWith('#')
      ? window.location.hash.slice(1)
      : window.location.hash;
    const hashParams = new URLSearchParams(hash);
    const idToken = hashParams.get('id_token');
    const state = hashParams.get('state') || sp.get('state') || '';
    const oauthError = hashParams.get('error') || sp.get('error');

    if (oauthError) {
      const msg =
        oauthError === 'access_denied'
          ? 'Google sign-in was cancelled. Tap Continue with Google whenever you are ready.'
          : 'Google sign-in could not be completed. Please try again.';
      window.location.replace(`/login?auth_error=${encodeURIComponent(msg)}`);
      return;
    }

    if (!idToken) {
      // Never show a manual email input — go straight to Google's native device account chooser
      window.location.replace(`/api/auth/google?next=${encodeURIComponent(nextPath)}`);
      return;
    }

    // Clear token fragment from browser URL bar immediately
    window.history.replaceState(null, '', window.location.pathname);

    fetch('/api/auth/google/verify-token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        idToken,
        state,
        next: nextPath,
      }),
    })
      .then(async (res) => {
        const data = (await res.json()) as { ok?: boolean; redirectTo?: string; error?: string };
        if (!res.ok || !data.ok) {
          setError(data.error || 'Could not verify your selected Google account.');
          return;
        }
        window.location.replace(data.redirectTo || '/membership/paywall');
      })
      .catch(() => {
        setError('Connection interrupted while verifying your Google account.');
      });
  }, [nextPath, sp]);

  return (
    <section className="mx-auto flex min-h-[60dvh] max-w-md items-center justify-center px-4 py-6">
      <div className="velvet-stage w-full rounded-3xl p-6 text-center sm:rounded-[32px] sm:p-8">
        {!error ? (
          <div className="flex flex-col items-center gap-3 py-4">
            <Loader2 className="h-7 w-7 animate-spin text-[#FB7185]" />
            <p className="text-sm font-semibold text-white">Completing Google Sign-In...</p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-2xl border border-rose-400/35 bg-rose-950/60 px-4 py-3 text-xs leading-relaxed text-rose-100">
              {error}
            </div>
            <Link
              href={`/login?next=${encodeURIComponent(nextPath)}`}
              className="btn-velvet inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Return to Sign In</span>
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}

export default function GoogleAuthHandoffPage() {
  return (
    <Suspense
      fallback={
        <section className="mx-auto flex min-h-[60dvh] max-w-md items-center justify-center px-4 py-6">
          <Loader2 className="h-7 w-7 animate-spin text-[#FB7185]" />
        </section>
      }
    >
      <GoogleCallbackReceiver />
    </Suspense>
  );
}
