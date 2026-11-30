'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, CheckCircle2, ShieldCheck } from '@/components/PremiumIcons';

const SUGGESTED_GOOGLE_ACCOUNTS = [
  {
    name: 'Artistry Reclaimed (Super Admin)',
    email: 'artistryreclaimed@gmail.com',
    avatarInitials: 'AR',
  },
  {
    name: 'Iniobong Ekpo',
    email: 'iniobong.ekpo@gmail.com',
    avatarInitials: 'IE',
  },
  {
    name: 'Anietie Udo',
    email: 'anietie.uyo@gmail.com',
    avatarInitials: 'AU',
  },
];

function GoogleChooserContent() {
  const router = useRouter();
  const sp = useSearchParams();
  const nextPath = sp.get('next') || '/';

  const [customMode, setCustomMode] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [confirmAdult, setConfirmAdult] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const signInWithGoogleIdentity = async (chosenEmail: string, chosenName: string) => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/google/sandbox', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: chosenEmail,
          fullName: chosenName,
          confirmAdult,
          next: nextPath,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        redirectTo?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error || 'Google authentication failed.');
        setLoading(false);
        return;
      }
      router.push(data.redirectTo || '/');
      router.refresh();
    } catch {
      setError('Network error during Google sign-in.');
      setLoading(false);
    }
  };

  return (
    <section className="mx-auto max-w-md px-3 pb-8 pt-4 sm:px-6">
      <div className="velvet-stage rounded-[32px] p-6 sm:p-8">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-white/20 bg-white/95 shadow">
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
          <h1 className="mt-3.5 text-xl font-semibold text-white">Sign in with Google</h1>
          <p className="mt-1 text-xs text-[#FFD4E0]/80">
            to continue to <strong className="text-white">MY ROSE</strong>
          </p>
        </div>

        <div className="mt-5">
          {error && (
            <div className="mb-4 rounded-2xl border border-rose-400/35 bg-rose-950/60 px-4 py-3 text-xs text-rose-100">
              {error}
            </div>
          )}

          <label className="mb-4 flex cursor-pointer items-center gap-2.5 rounded-2xl border border-white/15 bg-black/25 px-3.5 py-2.5 text-xs text-[#FFE4EC]">
            <input
              type="checkbox"
              checked={confirmAdult}
              onChange={(e) => setConfirmAdult(e.target.checked)}
              className="h-4 w-4 rounded accent-[#E11D48]"
            />
            <span>
              I confirm I am <strong className="text-white">18+ years old</strong> and agree to MY
              ROSE Terms.
            </span>
          </label>

          {!customMode ? (
            <div className="space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#FFD4E0]/75">
                Choose an account
              </p>
              {SUGGESTED_GOOGLE_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  disabled={loading}
                  onClick={() => signInWithGoogleIdentity(acc.email, acc.name)}
                  className="velvet-row flex w-full items-center gap-3.5 rounded-2xl p-3 text-left disabled:opacity-50"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-black/35 text-xs font-semibold text-white ring-1 ring-white/25">
                    {acc.avatarInitials}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-white">{acc.name}</p>
                    <p className="truncate text-xs text-[#FFD4E0]/80">{acc.email}</p>
                  </div>
                  <CheckCircle2 className="h-4 w-4 text-[#FDA4BA]" />
                </button>
              ))}

              <button
                type="button"
                onClick={() => setCustomMode(true)}
                className="velvet-pill mt-2 w-full py-2.5 text-xs"
              >
                Use another Google account
              </button>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                signInWithGoogleIdentity(email, fullName);
              }}
              className="space-y-3"
            >
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your Full Name"
                className="input-rose text-xs"
              />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="yourname@gmail.com"
                className="input-rose text-xs"
              />
              <button type="submit" disabled={loading} className="btn-burgundy w-full py-3">
                {loading ? 'Signing in...' : 'Continue to MY ROSE'}
              </button>
              <button
                type="button"
                onClick={() => setCustomMode(false)}
                className="block w-full text-center text-xs text-[#FFD4E0]/75 hover:text-white"
              >
                ← Back to accounts
              </button>
            </form>
          )}

          <div className="mt-5 rounded-2xl border border-white/12 bg-black/25 p-3 text-[11px] leading-relaxed text-[#FFD4E0]/72">
            <ShieldCheck className="mr-1 inline h-3.5 w-3.5 text-[#F43F6E]" />
            Configure <code className="font-mono text-white">GOOGLE_CLIENT_ID</code> &amp;{' '}
            <code className="font-mono text-white">GOOGLE_CLIENT_SECRET</code> in Vercel for live
            Google OAuth redirection.
          </div>

          <div className="mt-4 text-center">
            <Link
              href="/"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#FDA4BA] hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Sign-In Wall
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function GoogleAuthChooserPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-xs text-white/70">Loading...</div>}>
      <GoogleChooserContent />
    </Suspense>
  );
}
