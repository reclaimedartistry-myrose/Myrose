'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Lock, ShieldCheck } from 'lucide-react';

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          password,
          expectedRole: 'admin',
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        redirectTo?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error || 'Administrator authentication failed.');
        setLoading(false);
        return;
      }
      router.push(data.redirectTo || '/admin');
      router.refresh();
    } catch {
      setError('Network error.');
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14 sm:px-6">
      <div className="card-rose border-burgundy-200 p-7 sm:p-9">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-burgundy-50 px-3 py-1 text-xs font-semibold text-burgundy-700">
          <ShieldCheck className="h-3.5 w-3.5" />
          Restricted Staff Access
        </div>
        <h1 className="mt-3 font-serif text-3xl font-bold text-charcoal">
          Administrator Sign-In
        </h1>
        <p className="mt-1.5 text-xs leading-relaxed text-charcoal-secondary">
          All administrative sessions and document inspections are recorded in the platform audit
          trail.
        </p>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
            {error}
          </div>
        )}

        <div className="mt-6">
          <a
            href="/api/auth/google?next=%2Fadmin"
            className="flex w-full items-center justify-center gap-3 rounded-2xl border border-[#E5D7DA] bg-white px-4 py-3 text-sm font-semibold text-charcoal shadow-sm transition hover:border-burgundy-400 hover:bg-warmwhite"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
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
            Continue with Google (Admin)
          </a>

          <div className="my-4 flex items-center gap-3">
            <div className="h-px flex-1 bg-[#EFE4E6]" />
            <span className="text-[11px] uppercase tracking-widest text-charcoal-muted">
              or sign in with email
            </span>
            <div className="h-px flex-1 bg-[#EFE4E6]" />
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
              Administrator Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="artistryreclaimed@gmail.com"
              className="input-rose"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="input-rose"
            />
          </div>

          <button type="submit" disabled={loading} className="btn-burgundy w-full py-3.5">
            <Lock className="h-4 w-4" />
            {loading ? 'Authenticating...' : 'Enter Administrator Dashboard'}
          </button>
        </form>

        <div className="mt-5 space-y-2">
          <button
            type="button"
            onClick={() => {
              setEmail('artistryreclaimed@gmail.com');
              setPassword('MyRoseAdmin!2026');
            }}
            className="block w-full rounded-xl border border-burgundy-200 bg-burgundy-50/40 py-2 text-center text-xs font-semibold text-burgundy-700 hover:border-burgundy-400"
          >
            Fill Owner Admin (artistryreclaimed@gmail.com)
          </button>
          <button
            type="button"
            onClick={() => {
              setEmail('admin@myrose.ng');
              setPassword('MyRoseAdmin!2026');
            }}
            className="block w-full rounded-xl border border-[#EFE4E6] bg-warmwhite py-2 text-center text-xs font-medium text-charcoal-secondary hover:border-burgundy-300"
          >
            Fill Secondary Admin (admin@myrose.ng)
          </button>
        </div>
      </div>
    </div>
  );
}
