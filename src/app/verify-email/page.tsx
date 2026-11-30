'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { CheckCircle2, MailCheck, RefreshCw } from '@/components/PremiumIcons';

function VerifyEmailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialEmail = searchParams.get('email') || '';
  const magicToken = searchParams.get('token') || '';

  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState('');
  const [sandboxOtp, setSandboxOtp] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/auth/verify-email${initialEmail ? `?email=${encodeURIComponent(initialEmail)}` : ''}`)
      .then((r) => r.json())
      .then((data: { email?: string; emailVerified?: boolean; sandboxOtpPreview?: string }) => {
        if (data.email && !email) setEmail(data.email);
        if (data.sandboxOtpPreview) setSandboxOtp(data.sandboxOtpPreview);
        if (data.emailVerified) {
          router.push('/membership/paywall');
        }
      })
      .catch(() => {});
  }, [initialEmail, email, router]);

  useEffect(() => {
    if (!magicToken) return;
    setLoading(true);
    fetch('/api/auth/verify-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'verify', token: magicToken, email }),
    })
      .then((r) => r.json())
      .then((data: { ok?: boolean; redirectTo?: string; error?: string }) => {
        setLoading(false);
        if (data.ok) {
          router.push(data.redirectTo || '/membership/paywall');
          router.refresh();
        } else {
          setError(data.error || 'Verification link has expired.');
        }
      })
      .catch(() => {
        setLoading(false);
        setError('Unable to verify token.');
      });
  }, [magicToken, email, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'verify', email, code }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        redirectTo?: string;
      };
      setLoading(false);
      if (!res.ok || !data.ok) {
        setError(data.error || 'Invalid code.');
        return;
      }
      router.push(data.redirectTo || '/membership/paywall');
      router.refresh();
    } catch {
      setLoading(false);
      setError('Network error.');
    }
  };

  const handleResend = async () => {
    setError(null);
    setInfo(null);
    setResending(true);
    try {
      const res = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'resend', email }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        sandboxOtpPreview?: string;
        error?: string;
      };
      setResending(false);
      if (data.ok) {
        if (data.sandboxOtpPreview) setSandboxOtp(data.sandboxOtpPreview);
        setInfo('A fresh 6-digit verification code has been sent.');
      } else {
        setError(data.error || 'Could not resend code.');
      }
    } catch {
      setResending(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14 sm:px-6">
      <div className="card-rose p-7 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-burgundy-50 text-burgundy-700">
          <MailCheck className="h-7 w-7" />
        </div>
        <h1 className="mt-4 text-3xl font-bold text-charcoal">Verify Your Email</h1>
        <p className="mt-2 text-sm text-charcoal-secondary">
          Enter the 6-digit verification code sent to{' '}
          <strong className="text-charcoal">{email || 'your email'}</strong>.
        </p>

        {sandboxOtp && (
          <div className="mt-4 rounded-2xl border border-burgundy-200 bg-burgundy-50 p-3.5 text-left text-xs text-burgundy-900">
            <p className="font-semibold">Sandbox Email Delivery Preview:</p>
            <p className="mt-1">
              Your verification code is{' '}
              <button
                type="button"
                onClick={() => setCode(sandboxOtp)}
                className="rounded bg-[#22060F]/85 px-2.5 py-0.5 font-mono text-sm font-bold text-burgundy-700 underline"
              >
                {sandboxOtp}
              </button>{' '}
              (click to fill).
            </p>
          </div>
        )}

        {error && (
          <div className="mt-4 rounded-xl border border-rose-400/30 bg-rose-950/60 px-4 py-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        {info && (
          <div className="mt-4 rounded-xl border border-emerald-400/30 bg-emerald-950/55 px-4 py-3 text-xs text-emerald-200">
            {info}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4 text-left">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input-rose"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
              6-Digit Verification Code
            </label>
            <input
              type="text"
              required
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              placeholder="000000"
              className="input-rose text-center font-mono text-xl tracking-[0.35em]"
            />
          </div>

          <button type="submit" disabled={loading} className="btn-burgundy w-full py-3.5">
            <CheckCircle2 className="h-4 w-4" />
            {loading ? 'Verifying...' : 'Confirm & Continue'}
          </button>
        </form>

        <button
          type="button"
          onClick={handleResend}
          disabled={resending}
          className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-burgundy-700 hover:underline"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          {resending ? 'Sending fresh code...' : 'Resend verification code'}
        </button>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm">Loading...</div>}>
      <VerifyEmailContent />
    </Suspense>
  );
}
