'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2, Lock } from '@/components/PremiumIcons';

interface RememberedGoogleAccount {
  email: string;
  fullName: string;
}

const STORAGE_KEY = 'myrose_google_account_v1';

function getInitials(name: string, email: string): string {
  const src = (name || email.split('@')[0] || 'MR').trim();
  const parts = src.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return src.slice(0, 2).toUpperCase();
}

function GoogleChooserContent() {
  const sp = useSearchParams();
  const nextPath = sp.get('next') || '/';

  const [savedAccount, setSavedAccount] = useState<RememberedGoogleAccount | null>(null);
  const [useAnotherAccount, setUseAnotherAccount] = useState(false);

  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [needsAdminPassword, setNeedsAdminPassword] = useState(false);
  const [confirmAdult, setConfirmAdult] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as RememberedGoogleAccount;
        if (parsed?.email && parsed.email.includes('@')) {
          setSavedAccount(parsed);
        }
      }
    } catch {
      // Ignore storage access errors in private browsing
    }
  }, []);

  const completeSignIn = async (
    targetEmail: string,
    targetName: string,
    staffPassword?: string
  ) => {
    setError(null);
    setLoading(true);

    try {
      const res = await fetch('/api/auth/google/sandbox', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: targetEmail,
          fullName: targetName,
          adminPassword: staffPassword || undefined,
          confirmAdult,
          next: nextPath,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        redirectTo?: string;
        error?: string;
        requiresAdminPassword?: boolean;
        account?: RememberedGoogleAccount;
      };

      if (!res.ok || !data.ok) {
        if (data.requiresAdminPassword) {
          setNeedsAdminPassword(true);
          setUseAnotherAccount(true);
          setEmail(targetEmail);
          setFullName(targetName);
        }
        setError(data.error || 'Google sign-in could not be completed.');
        setLoading(false);
        return;
      }

      try {
        window.localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify(
            data.account || {
              email: targetEmail.toLowerCase().trim(),
              fullName: targetName.trim(),
            }
          )
        );
      } catch {
        // Ignore storage quota errors
      }

      window.location.assign(data.redirectTo || '/membership/paywall');
    } catch {
      setError('Connection interrupted during Google sign-in. Please try again.');
      setLoading(false);
    }
  };

  const showSavedChooser = Boolean(savedAccount && !useAnotherAccount && !needsAdminPassword);

  return (
    <section className="mx-auto max-w-md px-3 pb-3 pt-2 sm:px-6 sm:pb-8 sm:pt-5">
      <div className="velvet-stage rounded-3xl p-5 sm:rounded-[32px] sm:p-8">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-white/25 bg-white shadow-md">
            <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M12 10.2v3.9h5.5c-.2 1.2-.9 2.3-1.9 3l3.1 2.4c1.8-1.7 2.8-4.1 2.8-7 0-.7-.1-1.5-.2-2.3H12z"
              />
              <path
                fill="#34A853"
                d="M12 22c2.6 0 4.8-.9 6.4-2.4l-3.1-2.4c-.9.6-2 .9-3.3.9-2.5 0-4.7-1.7-5.5-4H3.3v2.5C4.9 19.8 8.2 22 12 22z"
              />
              <path
                fill="#4A90E2"
                d="M6.5 14.1c-.2-.6-.3-1.3-.3-2.1s.1-1.5.3-2.1V7.4H3.3C2.5 9 2 10.4 2 12s.5 3 1.3 4.6l3.2-2.5z"
              />
              <path
                fill="#FBBC05"
                d="M12 5.9c1.4 0 2.7.5 3.7 1.4l2.8-2.8C16.8 2.9 14.6 2 12 2 8.2 2 4.9 4.2 3.3 7.4l3.2 2.5c.8-2.3 3-4 5.5-4z"
              />
            </svg>
          </div>
          <h1 className="mt-3 text-lg font-semibold text-white sm:text-xl">
            Continue with Google
          </h1>
          <p className="mt-0.5 text-xs text-[#FFD4E0]/82">
            Instant verified sign-in to <strong className="text-white">MY ROSE</strong>
          </p>
        </div>

        <div className="mt-4">
          {error && (
            <div className="mb-3.5 rounded-2xl border border-rose-400/35 bg-rose-950/60 px-3.5 py-2.5 text-xs leading-relaxed text-rose-100">
              {error}
            </div>
          )}

          {showSavedChooser && savedAccount ? (
            <div className="space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#FFD4E0]/75">
                Choose your account
              </p>

              <button
                type="button"
                disabled={loading}
                onClick={() => completeSignIn(savedAccount.email, savedAccount.fullName)}
                className="velvet-row flex w-full items-center gap-3.5 rounded-2xl p-3.5 text-left transition hover:border-[#FDA4BA] disabled:opacity-60"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E11D48] text-xs font-bold text-white ring-2 ring-white/25">
                  {getInitials(savedAccount.fullName, savedAccount.email)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-white">
                    {savedAccount.fullName}
                  </p>
                  <p className="truncate text-xs text-[#FFD4E0]/85">{savedAccount.email}</p>
                </div>
                {loading ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-white" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#FDA4BA]" />
                )}
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  setError(null);
                  setUseAnotherAccount(true);
                }}
                className="velvet-pill w-full py-2.5 text-xs"
              >
                Use another Google account
              </button>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                completeSignIn(email, fullName, adminPassword);
              }}
              className="space-y-3"
            >
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#E2BEC8]">
                  Google Email Address
                </label>
                <input
                  type="email"
                  required
                  autoFocus
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (needsAdminPassword) setNeedsAdminPassword(false);
                  }}
                  placeholder="yourname@gmail.com"
                  className="input-rose py-2.5 text-xs"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#E2BEC8]">
                  Display Name <span className="text-[#FFD4E0]/60">(optional)</span>
                </label>
                <input
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your name"
                  className="input-rose py-2.5 text-xs"
                />
              </div>

              {needsAdminPassword && (
                <div>
                  <label className="mb-1 flex items-center gap-1 text-[11px] font-medium text-[#FDA4BA]">
                    <Lock className="h-3 w-3" />
                    Administrator Password
                  </label>
                  <input
                    type="password"
                    required
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="Enter staff password"
                    className="input-rose py-2.5 text-xs"
                  />
                </div>
              )}

              <label className="flex cursor-pointer items-center gap-2.5 rounded-2xl border border-white/15 bg-black/25 px-3 py-2 text-[11px] text-[#FFE4EC]">
                <input
                  type="checkbox"
                  checked={confirmAdult}
                  onChange={(e) => setConfirmAdult(e.target.checked)}
                  required
                  className="h-4 w-4 shrink-0 rounded accent-[#E11D48]"
                />
                <span>
                  I confirm I am <strong className="text-white">18+ years old</strong> and accept
                  MY ROSE Terms.
                </span>
              </label>

              <button
                type="submit"
                disabled={loading}
                className="btn-burgundy w-full py-3 text-xs font-semibold sm:text-sm"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                    <span>Signing in with Google...</span>
                  </>
                ) : (
                  <>
                    <span>Continue with Google</span>
                    <ArrowRight className="h-4 w-4 shrink-0" />
                  </>
                )}
              </button>

              {savedAccount && (
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setNeedsAdminPassword(false);
                    setUseAnotherAccount(false);
                  }}
                  className="block w-full text-center text-xs text-[#FFD4E0]/80 hover:text-white"
                >
                  ← Back to {savedAccount.email}
                </button>
              )}
            </form>
          )}

          <div className="mt-4 border-t hairline-rose pt-3.5 text-center">
            <Link
              href={`/login${nextPath && nextPath !== '/' ? `?next=${encodeURIComponent(nextPath)}` : ''}`}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#FDA4BA] hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Sign In
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function SandboxGoogleChooserPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-md px-4 py-12 text-center text-xs text-[#FFD4E0]">
          Connecting to Google...
        </div>
      }
    >
      <GoogleChooserContent />
    </Suspense>
  );
}
