'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle, ArrowRight, CheckCircle2, Lock, Mail, Sparkles } from '@/components/PremiumIcons';

function MemberRegisterContent() {
  const router = useRouter();
  const sp = useSearchParams();
  const urlEmail = sp.get('email') || '';
  const urlToken = sp.get('token') || '';

  const [step, setStep] = useState<'check_email' | 'verify_create'>(
    urlToken && urlEmail ? 'verify_create' : 'check_email'
  );
  const [email, setEmail] = useState(urlEmail);
  const [code, setCode] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [sandboxOtp, setSandboxOtp] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (urlEmail) setEmail(urlEmail);
  }, [urlEmail]);

  const handleCheckEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/member/check-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json()) as {
        authorised?: boolean;
        error?: string;
        sandboxOtpPreview?: string;
      };
      setLoading(false);
      if (!res.ok || !data.authorised) {
        setError(
          data.error ||
            'Your email address has not been authorised to register on My Rose. Please contact the administrator.'
        );
        return;
      }
      if (data.sandboxOtpPreview) {
        setSandboxOtp(data.sandboxOtpPreview);
      }
      setStep('verify_create');
    } catch {
      setLoading(false);
      setError('Unable to verify email authorisation right now.');
    }
  };

  const handleCompleteRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/member/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          code: urlToken ? undefined : code,
          token: urlToken || undefined,
          fullName,
          password,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        redirectTo?: string;
        error?: string;
      };
      setLoading(false);
      if (!res.ok || !data.ok) {
        setError(data.error || 'Could not complete registration.');
        return;
      }
      router.push(data.redirectTo || '/member/application');
      router.refresh();
    } catch {
      setLoading(false);
      setError('Network error completing registration.');
    }
  };

  return (
    <div className="mx-auto max-w-lg px-4 py-12 sm:px-6">
      <div className="card-rose p-6 sm:p-9">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-rosepink-100 px-3 py-1 text-xs font-semibold text-burgundy-700">
          <Sparkles className="h-3.5 w-3.5" />
          Pre-Approved Female Member Portal
        </div>

        <h1 className="mt-3 text-xl font-bold leading-tight text-charcoal sm:text-3xl">
          Become a My Rose Member
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-charcoal-secondary">
          Registration is restricted to email addresses pre-authorised by the MY ROSE
          administrator. Approved profiles appear only after complete verification.
        </p>

        {error && (
          <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-rose-400/30 bg-rose-950/60 p-4 text-sm text-rose-100">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
            <span>{error}</span>
          </div>
        )}

        {step === 'check_email' ? (
          <form onSubmit={handleCheckEmail} className="mt-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                Enter Your Pre-Approved Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="your.approved.email@example.com"
                className="input-rose"
              />
            </div>

            <button type="submit" disabled={loading} className="btn-burgundy w-full py-3.5">
              <Mail className="h-4 w-4" />
              {loading ? 'Checking Authorisation...' : 'Verify Email Authorisation'}
              <ArrowRight className="h-4 w-4" />
            </button>

            <details className="rounded-2xl border border-white/14 bg-warmwhite p-3.5 text-xs text-charcoal-secondary">
              <summary className="cursor-pointer font-semibold text-charcoal">
                Sample Pre-Approved Emails (For Testing)
              </summary>
              <div className="mt-2 space-y-1.5">
                <button
                  type="button"
                  onClick={() => setEmail('invite.rose@myrose.ng')}
                  className="block font-mono text-burgundy-700 underline"
                >
                  invite.rose@myrose.ng
                </button>
                <button
                  type="button"
                  onClick={() => setEmail('saviour.uyo@myrose.ng')}
                  className="block font-mono text-burgundy-700 underline"
                >
                  saviour.uyo@myrose.ng
                </button>
                <p className="text-[11px] text-charcoal-muted">
                  Or add any email in the Administrator Approved Email Management panel.
                </p>
              </div>
            </details>
          </form>
        ) : (
          <form onSubmit={handleCompleteRegistration} className="mt-6 space-y-4">
            <div className="rounded-2xl border border-emerald-400/30 bg-emerald-950/55 p-3.5 text-xs text-emerald-100">
              <CheckCircle2 className="mr-1.5 inline h-4 w-4 text-emerald-300" />
              <strong>{email}</strong> is authorised! Complete verification below to access your
              application form.
            </div>

            {sandboxOtp && !urlToken && (
              <div className="rounded-2xl border border-burgundy-200 bg-burgundy-50 p-3.5 text-xs text-burgundy-900">
                <strong>Sandbox Mail Preview:</strong> Verification Code is{' '}
                <button
                  type="button"
                  onClick={() => setCode(sandboxOtp)}
                  className="rounded bg-[#22060F]/85 px-2 py-0.5 font-mono text-sm font-bold text-burgundy-700 underline"
                >
                  {sandboxOtp}
                </button>{' '}
                (click to fill).
              </div>
            )}

            {!urlToken && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                  6-Digit Email Verification Code
                </label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="000000"
                  className="input-rose text-center font-mono text-lg tracking-[0.3em]"
                />
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                Your Full Legal Name (Confidential)
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="First & Last Name"
                className="input-rose"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                Create Account Password (8+ characters)
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Choose a strong password"
                className="input-rose"
              />
            </div>

            <button type="submit" disabled={loading} className="btn-burgundy w-full py-3.5">
              <Lock className="h-4 w-4" />
              {loading ? 'Creating Member Account...' : 'Create Account & Start Application'}
            </button>
          </form>
        )}

        <div className="mt-6 border-t border-white/14 pt-5 text-center text-xs text-charcoal-secondary">
          Already completed registration?{' '}
          <Link href="/login" className="font-semibold text-burgundy-700 hover:underline">
            Sign in to continue your application
          </Link>
          {' • '}
          <Link href="/contact" className="text-charcoal-muted hover:text-burgundy-700">
            Contact Administrator
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function FemaleMemberRegisterPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm">Loading...</div>}>
      <MemberRegisterContent />
    </Suspense>
  );
}
