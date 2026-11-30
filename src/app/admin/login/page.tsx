'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Lock, ShieldCheck } from '@/components/PremiumIcons';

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
    <section className="mx-auto max-w-md px-3 pb-8 pt-4 sm:px-6">
      <div className="velvet-stage rounded-[32px] p-6 sm:p-8">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/25 px-3 py-1 text-[11px] font-semibold text-[#FDA4BA]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#F43F6E]" />
          Restricted Staff Access
        </div>
        <h1 className="mt-3 text-2xl font-semibold text-white">Administrator Sign-In</h1>
        <p className="mt-1 text-xs leading-relaxed text-[#FFD4E0]/80">
          All administrative sessions and verification inspections are recorded in the audit log.
        </p>

        {error && (
          <div className="mt-4 rounded-2xl border border-rose-400/35 bg-rose-950/60 px-4 py-3 text-xs text-rose-100">
            {error}
          </div>
        )}

        <div className="mt-6">
          <a
            href="/api/auth/google?next=%2Fadmin"
            className="flex w-full items-center justify-center gap-3 rounded-full border border-white/25 bg-white/95 px-5 py-3 text-xs font-semibold text-[#18040A] shadow-md transition hover:bg-white"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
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
            <div className="h-px flex-1 bg-white/15" />
            <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#FFD4E0]/70">
              or email
            </span>
            <div className="h-px flex-1 bg-white/15" />
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-[11px] font-medium text-[#FFD4E0]">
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
            <label className="mb-1 block text-[11px] font-medium text-[#FFD4E0]">Password</label>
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
            {loading ? 'Authenticating...' : 'Enter Administrator Console'}
          </button>
        </form>

        <div className="mt-5 space-y-2">
          <button
            type="button"
            onClick={() => {
              setEmail('artistryreclaimed@gmail.com');
              setPassword('MyRoseAdmin!2026');
            }}
            className="velvet-pill w-full py-2 text-xs"
          >
            Fill Owner Admin (artistryreclaimed@gmail.com)
          </button>
          <button
            type="button"
            onClick={() => {
              setEmail('admin@myrose.ng');
              setPassword('MyRoseAdmin!2026');
            }}
            className="block w-full rounded-full border border-white/12 bg-black/25 py-2 text-center text-[11px] font-medium text-[#FFD4E0]/75 hover:text-white"
          >
            Fill Secondary Admin (admin@myrose.ng)
          </button>
        </div>
      </div>
    </section>
  );
}
