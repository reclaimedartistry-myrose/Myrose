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

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
              Administrator Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@myrose.ng"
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

        <button
          type="button"
          onClick={() => {
            setEmail('admin@myrose.ng');
            setPassword('MyRoseAdmin!2026');
          }}
          className="mt-5 block w-full rounded-xl border border-[#EFE4E6] bg-warmwhite py-2 text-center text-xs font-medium text-charcoal-secondary hover:border-burgundy-300"
        >
          Fill Bootstrap Admin Credentials (admin@myrose.ng)
        </button>
      </div>
    </div>
  );
}
