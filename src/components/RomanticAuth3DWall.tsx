'use client';

import { useCallback, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Lock,
  RotateCw,
  ShieldCheck,
} from 'lucide-react';
import { RomanticRose3DScene } from '@/components/RomanticRose3DScene';
import { NIGERIAN_LOCATIONS } from '@/lib/locations-data';

type AuthFace = 'signin' | 'signup';
type SignInSubView = 'default' | 'forgot_request' | 'forgot_confirm' | 'verify_otp';

interface RomanticAuth3DWallProps {
  initialMode?: AuthFace;
  nextPath?: string | null;
  nextRedirect?: string | null;
  authError?: string | null;
}

export function RomanticAuth3DWall({
  initialMode = 'signin',
  nextPath,
  nextRedirect,
  authError = null,
}: RomanticAuth3DWallProps) {
  const effectiveNext = nextPath || nextRedirect || '/';
  const router = useRouter();
  const [face, setFace] = useState<AuthFace>(initialMode);
  const [subView, setSubView] = useState<SignInSubView>('default');

  const cardContainerRef = useRef<HTMLDivElement | null>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  // Sign-In state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Sign-Up state
  const [fullName, setFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState('Male');
  const [preferredLocation, setPreferredLocation] = useState('Uyo, Akwa Ibom');
  const [confirmAdult, setConfirmAdult] = useState(false);

  // OTP / Recovery state
  const [pendingEmail, setPendingEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [sandboxOtp, setSandboxOtp] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(authError);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const el = cardContainerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((-ny * 6).toFixed(2)),
      ry: Number((nx * 7).toFixed(2)),
    });
  }, []);

  const handleMouseLeave = useCallback(() => {
    setTilt({ rx: 0, ry: 0 });
  }, []);

  const flipTo = (target: AuthFace) => {
    setError(null);
    setInfoMessage(null);
    setSubView('default');
    setFace(target);
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    setLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: loginEmail,
          password: loginPassword,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        role?: string;
        emailVerified?: boolean;
        redirectTo?: string;
      };

      if (!res.ok || !data.ok) {
        setError(data.error || 'Invalid email address or password.');
        setLoading(false);
        return;
      }

      if (data.role === 'customer' && data.emailVerified === false) {
        setPendingEmail(loginEmail.toLowerCase().trim());
        const otpRes = await fetch('/api/auth/verify-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'resend', email: loginEmail }),
        });
        const otpData = (await otpRes.json()) as { sandboxOtpPreview?: string };
        if (otpData.sandboxOtpPreview) setSandboxOtp(otpData.sandboxOtpPreview);
        setSubView('verify_otp');
        setLoading(false);
        return;
      }

      const target =
        effectiveNext && effectiveNext !== '/' && data.role === 'customer'
          ? effectiveNext
          : data.redirectTo || '/';
      router.push(target);
      router.refresh();
    } catch {
      setError('Connection error. Please try again.');
      setLoading(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    setLoading(true);

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          email: regEmail,
          password: regPassword,
          dateOfBirth,
          gender,
          preferredLocation,
          confirmAdult,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        email?: string;
        sandboxOtpPreview?: string;
      };

      if (!res.ok || !data.ok) {
        setError(data.error || 'Unable to create account.');
        setLoading(false);
        return;
      }

      setPendingEmail(data.email || regEmail.toLowerCase().trim());
      if (data.sandboxOtpPreview) {
        setSandboxOtp(data.sandboxOtpPreview);
      }
      setFace('signin');
      setSubView('verify_otp');
      setInfoMessage('Enter the 6-digit verification code sent to your email to continue.');
      setLoading(false);
    } catch {
      setError('Connection error during registration.');
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'verify',
          email: pendingEmail,
          code: otpCode,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        redirectTo?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error || 'Invalid or expired verification code.');
        setLoading(false);
        return;
      }
      const target = effectiveNext && effectiveNext !== '/' ? effectiveNext : data.redirectTo || '/';
      router.push(target);
      router.refresh();
    } catch {
      setError('Unable to verify code right now.');
      setLoading(false);
    }
  };

  const handleRequestPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/password-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'request', email: loginEmail }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        sandboxOtpPreview?: string;
        error?: string;
      };
      setLoading(false);
      if (!res.ok || !data.ok) {
        setError(data.error || 'Unable to send reset code.');
        return;
      }
      if (data.sandboxOtpPreview) setSandboxOtp(data.sandboxOtpPreview);
      setInfoMessage(data.message || 'Check your email for the 6-digit recovery code.');
      setSubView('forgot_confirm');
    } catch {
      setLoading(false);
      setError('Network error.');
    }
  };

  const handleConfirmPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/password-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'confirm',
          email: loginEmail,
          code: otpCode,
          newPassword,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string; error?: string };
      setLoading(false);
      if (!res.ok || !data.ok) {
        setError(data.error || 'Could not update password.');
        return;
      }
      setInfoMessage(data.message || 'Password updated. Sign in below.');
      setLoginPassword('');
      setSubView('default');
    } catch {
      setLoading(false);
      setError('Network error.');
    }
  };

  const akwaIbomLocs = NIGERIAN_LOCATIONS.filter((l) => l.isAkwaIbom);
  const otherLocs = NIGERIAN_LOCATIONS.filter((l) => !l.isAkwaIbom);

  const fillDemo = (email: string, pass: string) => {
    setFace('signin');
    setSubView('default');
    setLoginEmail(email);
    setLoginPassword(pass);
    setError(null);
  };

  const isFlipped = face === 'signup';

  return (
    <section className="mx-auto max-w-5xl px-3 pb-8 pt-2 sm:px-6">
      <div className="velvet-stage relative overflow-hidden rounded-[32px] px-5 py-7 sm:px-9 sm:py-10">
        {/* Subtle 3D Blooming Velvet Rose & Floating Petals integrated inside the crimson stage */}
        <RomanticRose3DScene variant="wall" className="absolute inset-0 z-0 opacity-55" />

        <div className="relative z-10">
          {/* Top Mode Bar (matches reference screen header inside crimson sheet) */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-white/90">
                PRIVATE ACCESS
              </p>
              <p className="text-[11px] font-medium text-[#FFD4E0]/80">
                AKWA IBOM • 18+ VERIFIED
              </p>
            </div>

            <div className="inline-flex items-center rounded-full border border-white/20 bg-black/30 p-1 backdrop-blur-md">
              <button
                type="button"
                onClick={() => flipTo('signin')}
                className={`rounded-full px-3.5 py-1 text-[11px] font-semibold transition ${
                  !isFlipped
                    ? 'bg-gradient-to-b from-[#FF4777] to-[#C81444] text-white shadow'
                    : 'text-[#FFD4E0]/75 hover:text-white'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => flipTo('signup')}
                className={`rounded-full px-3.5 py-1 text-[11px] font-semibold transition ${
                  isFlipped
                    ? 'bg-gradient-to-b from-[#FF4777] to-[#C81444] text-white shadow'
                    : 'text-[#FFD4E0]/75 hover:text-white'
                }`}
              >
                Register
              </button>
            </div>
          </div>

          <div className="mt-7 grid items-center gap-8 lg:grid-cols-12">
            {/* Left / Top Identity Halo (inspired by reference circular halo portrait) */}
            <div className="text-center lg:col-span-5 lg:text-left">
              <div className="mx-auto flex h-28 w-28 items-center justify-center rounded-full border border-white/15 bg-black/25 p-2 shadow-[0_0_50px_rgba(244,63,110,0.35)] lg:mx-0">
                <div className="flex h-full w-full items-center justify-center rounded-full border border-[#FF85A2]/35 bg-[#3D0717]/80 p-1.5">
                  <img
                    src="/icons/icon-192.png"
                    alt="My Rose"
                    className="h-full w-full rounded-full object-cover"
                  />
                </div>
              </div>

              <h1 className="mt-5 text-2xl font-semibold tracking-[-0.025em] text-white sm:text-3xl">
                Discover the women around you.
              </h1>
              <p className="mx-auto mt-2.5 max-w-md text-xs leading-relaxed text-[#FFE4EC]/80 sm:text-sm lg:mx-0">
                Sign in to choose your city across Uyo, Eket, Ikot Ekpene, Oron &amp; beyond, set
                your companionship preferences, and unlock 24-hour verified discovery.
              </p>

              <div className="mt-5 hidden border-t hairline-rose pt-4 text-[11px] text-[#FFD4E0]/70 lg:block">
                Individually curated profiles • Server-verified NGN passes • Discreet 18+ access
              </div>
            </div>

            {/* Right: 3D Perspective-Tilt & Flip Auth Card */}
            <div
              ref={cardContainerRef}
              onMouseMove={handleMouseMove}
              onMouseLeave={handleMouseLeave}
              className="lg:col-span-7"
              style={{ perspective: '1400px' }}
            >
              <div
                className="mx-auto w-full max-w-md transition-transform duration-200 ease-out"
                style={{
                  transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
                  transformStyle: 'preserve-3d',
                }}
              >
                <div
                  className="relative w-full transition-transform duration-700"
                  style={{
                    transformStyle: 'preserve-3d',
                    transform: isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
                  }}
                >
                  {/* ================= FRONT FACE: SIGN IN / OTP / RECOVERY ================= */}
                  <div
                    className={`${isFlipped ? 'pointer-events-none absolute inset-0 opacity-0' : 'relative opacity-100'} transition-opacity duration-300`}
                    style={{ backfaceVisibility: 'hidden' }}
                  >
                    <div className="velvet-card rounded-[28px] p-6 sm:p-7">
                      <div className="flex items-center justify-between">
                        <div>
                          <h2 className="text-lg font-semibold text-white">
                            {subView === 'verify_otp'
                              ? 'Verify Email'
                              : subView === 'forgot_request' || subView === 'forgot_confirm'
                                ? 'Reset Password'
                                : 'Welcome Back'}
                          </h2>
                          <p className="mt-0.5 text-xs text-[#E2BEC8]">
                            {subView === 'default'
                              ? 'Sign in to select your location and meet a Rose'
                              : 'Complete verification to continue'}
                          </p>
                        </div>

                        {subView === 'default' && (
                          <button
                            type="button"
                            onClick={() => flipTo('signup')}
                            className="velvet-pill px-3 py-1.5 text-[11px]"
                          >
                            <RotateCw className="h-3 w-3" />
                            Flip
                          </button>
                        )}
                      </div>

                      {error && !isFlipped && (
                        <div className="mt-4 rounded-2xl border border-rose-400/35 bg-rose-950/60 px-4 py-3 text-xs text-rose-100">
                          {error}
                        </div>
                      )}

                      {infoMessage && !isFlipped && (
                        <div className="mt-4 rounded-2xl border border-emerald-400/35 bg-emerald-950/50 px-4 py-3 text-xs text-emerald-100">
                          {infoMessage}
                        </div>
                      )}

                      {subView === 'default' && (
                        <>
                          {/* Google Sign-In */}
                          <a
                            href={`/api/auth/google?next=${encodeURIComponent(effectiveNext)}`}
                            className="mt-5 flex w-full items-center justify-center gap-3 rounded-full border border-white/25 bg-white/95 px-5 py-3 text-xs font-semibold text-[#18040A] shadow-md transition hover:bg-white"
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
                            Continue with Google
                          </a>

                          <div className="my-4 flex items-center gap-3">
                            <div className="h-px flex-1 bg-white/12" />
                            <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#E2BEC8]/70">
                              or email
                            </span>
                            <div className="h-px flex-1 bg-white/12" />
                          </div>

                          <form onSubmit={handleSignIn} className="space-y-3.5">
                            <div>
                              <label className="mb-1 block text-[11px] font-medium text-[#E2BEC8]">
                                Email Address
                              </label>
                              <input
                                type="email"
                                required
                                value={loginEmail}
                                onChange={(e) => setLoginEmail(e.target.value)}
                                placeholder="you@example.com"
                                className="input-rose"
                              />
                            </div>

                            <div>
                              <div className="mb-1 flex items-center justify-between">
                                <label className="text-[11px] font-medium text-[#E2BEC8]">
                                  Password
                                </label>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setError(null);
                                    setSubView('forgot_request');
                                  }}
                                  className="text-[11px] font-medium text-[#FDA4BA] hover:text-white"
                                >
                                  Forgot password?
                                </button>
                              </div>
                              <input
                                type="password"
                                required
                                value={loginPassword}
                                onChange={(e) => setLoginPassword(e.target.value)}
                                placeholder="Enter password"
                                className="input-rose"
                              />
                            </div>

                            <button
                              type="submit"
                              disabled={loading}
                              className="btn-burgundy mt-1 w-full py-3.5"
                            >
                              <Lock className="h-3.5 w-3.5" />
                              {loading ? 'Signing In...' : 'Sign In & Choose Location'}
                              <ArrowRight className="h-3.5 w-3.5" />
                            </button>
                          </form>

                          <div className="mt-4 text-center">
                            <button
                              type="button"
                              onClick={() => flipTo('signup')}
                              className="text-xs font-medium text-[#FDA4BA] hover:text-white"
                            >
                              New to MY ROSE? Create an 18+ Account →
                            </button>
                          </div>

                          {/* Discreet Quick-Fill Demo Accounts */}
                          <details className="mt-4 rounded-2xl border border-white/12 bg-black/25 p-3 text-xs">
                            <summary className="cursor-pointer text-[11px] font-medium text-[#E2BEC8]">
                              Quick Test Accounts (1-Click Fill)
                            </summary>
                            <div className="mt-2.5 grid gap-1.5 text-left">
                              <button
                                type="button"
                                onClick={() =>
                                  fillDemo('chidi.ph@myrose.ng', 'CustomerRose!2026')
                                }
                                className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[11px] text-[#FFE4EC] hover:border-[#F43F6E]"
                              >
                                <strong className="text-white">Customer (Concierge → Paywall):</strong>{' '}
                                chidi.ph@myrose.ng
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  fillDemo('ekanem.customer@myrose.ng', 'CustomerRose!2026')
                                }
                                className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[11px] text-[#FFE4EC] hover:border-[#F43F6E]"
                              >
                                <strong className="text-white">Customer (Active 24h Pass):</strong>{' '}
                                ekanem.customer@myrose.ng
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  fillDemo('artistryreclaimed@gmail.com', 'MyRoseAdmin!2026')
                                }
                                className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[11px] text-[#FFE4EC] hover:border-[#F43F6E]"
                              >
                                <strong className="text-white">Administrator:</strong>{' '}
                                artistryreclaimed@gmail.com
                              </button>
                            </div>
                          </details>
                        </>
                      )}

                      {subView === 'forgot_request' && (
                        <form onSubmit={handleRequestPasswordReset} className="mt-5 space-y-4">
                          <p className="text-xs text-[#E2BEC8]">
                            Enter your account email to receive a 6-digit recovery code.
                          </p>
                          <input
                            type="email"
                            required
                            value={loginEmail}
                            onChange={(e) => setLoginEmail(e.target.value)}
                            placeholder="you@example.com"
                            className="input-rose"
                          />
                          <button type="submit" disabled={loading} className="btn-burgundy w-full">
                            {loading ? 'Sending...' : 'Send 6-Digit Recovery Code'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setSubView('default')}
                            className="block w-full text-center text-xs text-[#E2BEC8] hover:text-white"
                          >
                            ← Back to Sign In
                          </button>
                        </form>
                      )}

                      {subView === 'forgot_confirm' && (
                        <form onSubmit={handleConfirmPasswordReset} className="mt-5 space-y-3.5">
                          {sandboxOtp && (
                            <div className="rounded-xl border border-emerald-400/30 bg-emerald-950/50 p-3 text-xs text-emerald-100">
                              Sandbox Recovery Code:{' '}
                              <button
                                type="button"
                                onClick={() => setOtpCode(sandboxOtp)}
                                className="rounded bg-white/15 px-2 py-0.5 font-mono font-semibold text-white underline"
                              >
                                {sandboxOtp}
                              </button>
                            </div>
                          )}
                          <input
                            type="text"
                            required
                            maxLength={6}
                            value={otpCode}
                            onChange={(e) => setOtpCode(e.target.value)}
                            placeholder="6-Digit Code"
                            className="input-rose text-center font-mono text-lg tracking-widest"
                          />
                          <input
                            type="password"
                            required
                            minLength={8}
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            placeholder="New password (8+ characters)"
                            className="input-rose"
                          />
                          <button type="submit" disabled={loading} className="btn-burgundy w-full">
                            <KeyRound className="h-4 w-4" />
                            {loading ? 'Updating...' : 'Save New Password'}
                          </button>
                        </form>
                      )}

                      {subView === 'verify_otp' && (
                        <form onSubmit={handleVerifyOtp} className="mt-5 space-y-4">
                          <p className="text-xs text-[#E2BEC8]">
                            Enter the 6-digit verification code sent to{' '}
                            <strong className="text-white">{pendingEmail}</strong>.
                          </p>
                          {sandboxOtp && (
                            <div className="rounded-xl border border-emerald-400/30 bg-emerald-950/50 p-3 text-xs text-emerald-100">
                              Instant Preview Code:{' '}
                              <button
                                type="button"
                                onClick={() => setOtpCode(sandboxOtp)}
                                className="rounded bg-white/15 px-2 py-0.5 font-mono font-semibold text-white underline"
                              >
                                {sandboxOtp}
                              </button>
                            </div>
                          )}
                          <input
                            type="text"
                            inputMode="numeric"
                            required
                            maxLength={6}
                            value={otpCode}
                            onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                            placeholder="000000"
                            className="input-rose text-center font-mono text-2xl tracking-[0.35em]"
                          />
                          <button
                            type="submit"
                            disabled={loading || otpCode.length < 6}
                            className="btn-burgundy w-full py-3.5"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                            {loading ? 'Verifying...' : 'Verify & Enter MY ROSE'}
                          </button>
                        </form>
                      )}
                    </div>
                  </div>

                  {/* ================= BACK FACE: 3D SIGN UP FORM ================= */}
                  <div
                    className={`${isFlipped ? 'relative opacity-100' : 'pointer-events-none absolute inset-0 opacity-0'} transition-opacity duration-300`}
                    style={{
                      backfaceVisibility: 'hidden',
                      transform: 'rotateY(180deg)',
                    }}
                  >
                    <div className="velvet-card rounded-[28px] p-6 sm:p-7">
                      <div className="flex items-center justify-between">
                        <div>
                          <h2 className="text-lg font-semibold text-white">Create 18+ Account</h2>
                          <p className="mt-0.5 text-xs text-[#E2BEC8]">
                            Join MY ROSE to unlock curated discovery
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => flipTo('signin')}
                          className="velvet-pill px-3 py-1.5 text-[11px]"
                        >
                          <RotateCw className="h-3 w-3" />
                          Sign In
                        </button>
                      </div>

                      {error && isFlipped && (
                        <div className="mt-4 rounded-2xl border border-rose-400/35 bg-rose-950/60 px-4 py-3 text-xs text-rose-100">
                          {error}
                        </div>
                      )}

                      <a
                        href={`/api/auth/google?next=${encodeURIComponent(effectiveNext)}`}
                        className="mt-4 flex w-full items-center justify-center gap-3 rounded-full border border-white/25 bg-white/95 px-5 py-2.5 text-xs font-semibold text-[#18040A] shadow-md transition hover:bg-white"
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
                        Sign Up with Google
                      </a>

                      <div className="my-3.5 flex items-center gap-3">
                        <div className="h-px flex-1 bg-white/12" />
                        <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#E2BEC8]/70">
                          or register with email
                        </span>
                        <div className="h-px flex-1 bg-white/12" />
                      </div>

                      <form onSubmit={handleSignUp} className="space-y-3">
                        <div className="grid gap-2.5 sm:grid-cols-2">
                          <input
                            type="text"
                            required
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder="Full Name"
                            className="input-rose py-2.5 text-xs"
                          />
                          <input
                            type="email"
                            required
                            value={regEmail}
                            onChange={(e) => setRegEmail(e.target.value)}
                            placeholder="Email Address"
                            className="input-rose py-2.5 text-xs"
                          />
                        </div>

                        <div className="grid gap-2.5 sm:grid-cols-2">
                          <div>
                            <label className="mb-1 block text-[10px] font-medium text-[#E2BEC8]">
                              Birth Date (18+)
                            </label>
                            <input
                              type="date"
                              required
                              value={dateOfBirth}
                              onChange={(e) => setDateOfBirth(e.target.value)}
                              className="input-rose py-2 text-xs"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[10px] font-medium text-[#E2BEC8]">
                              Gender
                            </label>
                            <select
                              value={gender}
                              onChange={(e) => setGender(e.target.value)}
                              className="input-rose py-2 text-xs"
                            >
                              <option value="Male">Male</option>
                              <option value="Female">Female</option>
                              <option value="Prefer not to say">Prefer not to say</option>
                            </select>
                          </div>
                        </div>

                        <div className="grid gap-2.5 sm:grid-cols-2">
                          <select
                            value={preferredLocation}
                            onChange={(e) => setPreferredLocation(e.target.value)}
                            aria-label="Preferred Location"
                            className="input-rose py-2.5 text-xs"
                          >
                            <optgroup label="Akwa Ibom State">
                              {akwaIbomLocs.map((l) => (
                                <option key={l.id} value={`${l.town}, ${l.state}`}>
                                  {l.town}, {l.state}
                                </option>
                              ))}
                            </optgroup>
                            <optgroup label="Other Nigerian Cities">
                              {otherLocs.map((l) => (
                                <option key={l.id} value={`${l.town}, ${l.state}`}>
                                  {l.town}, {l.state}
                                </option>
                              ))}
                            </optgroup>
                          </select>

                          <input
                            type="password"
                            required
                            minLength={8}
                            value={regPassword}
                            onChange={(e) => setRegPassword(e.target.value)}
                            placeholder="Password (8+ chars)"
                            className="input-rose py-2.5 text-xs"
                          />
                        </div>

                        <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-white/12 bg-black/25 p-2.5 text-[11px] leading-snug text-[#E2BEC8]">
                          <input
                            type="checkbox"
                            checked={confirmAdult}
                            onChange={(e) => setConfirmAdult(e.target.checked)}
                            required
                            className="mt-0.5 h-4 w-4 rounded border-white/30 accent-[#E11D48]"
                          />
                          <span>
                            I confirm I am at least <strong className="text-white">18 years old</strong> and
                            accept the{' '}
                            <Link href="/terms" className="font-semibold text-[#FDA4BA] underline">
                              Terms
                            </Link>{' '}
                            &amp;{' '}
                            <Link href="/privacy" className="font-semibold text-[#FDA4BA] underline">
                              Privacy Policy
                            </Link>
                            .
                          </span>
                        </label>

                        <button type="submit" disabled={loading} className="btn-burgundy w-full py-3">
                          <ShieldCheck className="h-4 w-4" />
                          {loading ? 'Creating Account...' : 'Create Account & Continue'}
                        </button>
                      </form>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
