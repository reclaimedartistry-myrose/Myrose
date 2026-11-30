'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Lock,
  MailCheck,
  RefreshCw,
  RotateCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { RomanticRose3DScene } from '@/components/RomanticRose3DScene';
import { NIGERIAN_LOCATIONS } from '@/lib/locations-data';

interface RomanticAuth3DWallProps {
  initialMode?: 'signin' | 'signup';
  nextRedirect?: string | null;
  authError?: string | null;
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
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
  );
}

export function RomanticAuth3DWall({
  initialMode = 'signin',
  nextRedirect = null,
  authError = null,
}: RomanticAuth3DWallProps) {
  const router = useRouter();
  const [face, setFace] = useState<'signin' | 'signup'>(initialMode);
  const [subView, setSubView] = useState<
    'default' | 'verify_otp' | 'forgot_request' | 'forgot_confirm'
  >('default');

  // 3D Interactive Pointer Tilt State
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, glareX: 50, glareY: 30 });

  // Sign-In state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Sign-Up state
  const [fullName, setFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('1997-06-15');
  const [gender, setGender] = useState('Male');
  const [preferredLocation, setPreferredLocation] = useState('Uyo, Akwa Ibom');
  const [confirmAdult, setConfirmAdult] = useState(true);

  // Inline OTP & Password Recovery state
  const [otpCode, setOtpCode] = useState('');
  const [sandboxOtp, setSandboxOtp] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(
    authError ? 'Google sign-in could not be completed. Please try again.' : null
  );
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width; // 0..1
    const ny = (e.clientY - rect.top) / rect.height; // 0..1
    const ry = (nx - 0.5) * 9;
    const rx = (0.5 - ny) * 7;
    setTilt({
      rx,
      ry,
      glareX: Math.round(nx * 100),
      glareY: Math.round(ny * 100),
    });
  };

  const resetTilt = () => {
    setTilt({ rx: 0, ry: 0, glareX: 50, glareY: 30 });
  };

  const flipTo = (target: 'signin' | 'signup') => {
    setError(null);
    setInfoMessage(null);
    setSubView('default');
    setFace(target);
  };

  const googleHref = `/api/auth/google?next=${encodeURIComponent(nextRedirect || '/')}`;

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        redirectTo?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error || 'Invalid email or password.');
        setLoading(false);
        return;
      }
      router.push(nextRedirect || data.redirectTo || '/');
      router.refresh();
    } catch {
      setError('Unable to sign in right now. Please try again.');
      setLoading(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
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
      setLoading(false);
      if (!res.ok || !data.ok) {
        setError(data.error || 'Could not create your account.');
        return;
      }
      if (data.sandboxOtpPreview) {
        setSandboxOtp(data.sandboxOtpPreview);
        setOtpCode(data.sandboxOtpPreview);
      }
      setSubView('verify_otp');
    } catch {
      setLoading(false);
      setError('Network error while creating your account.');
    }
  };

  const handleVerifyInlineOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'verify',
          email: regEmail,
          code: otpCode,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        redirectTo?: string;
      };
      setLoading(false);
      if (!res.ok || !data.ok) {
        setError(data.error || 'Invalid verification code.');
        return;
      }
      router.push(nextRedirect || data.redirectTo || '/');
      router.refresh();
    } catch {
      setLoading(false);
      setError('Network error verifying email.');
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
        setError(data.error || 'Could not request recovery code.');
        return;
      }
      if (data.sandboxOtpPreview) {
        setSandboxOtp(data.sandboxOtpPreview);
        setOtpCode(data.sandboxOtpPreview);
      }
      setInfoMessage(data.message || 'Recovery code sent.');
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
    <section className="relative min-h-[calc(100dvh-4rem)] overflow-hidden bg-gradient-to-br from-[#23040C] via-[#480B1C] to-[#1D040B] py-8 sm:py-12 flex items-center">
      {/* Ambient Radial Velvet Glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-32 top-10 h-96 w-96 rounded-full bg-[#B53E60]/25 blur-[110px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 bottom-10 h-96 w-96 rounded-full bg-[#EB97B1]/20 blur-[120px]"
      />

      {/* Real-Time Interactive Three.js 3D Blooming Rose & Floating Petals */}
      <RomanticRose3DScene variant="wall" className="absolute inset-0 z-0" />

      <div className="relative z-10 mx-auto w-full max-w-6xl px-4 sm:px-6">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          {/* Left Romantic Editorial Welcome */}
          <div className="text-center lg:col-span-6 lg:text-left">
            <div className="inline-flex items-center gap-2 rounded-full border border-rosepink-300/30 bg-white/10 px-4 py-1.5 text-xs font-semibold tracking-[0.2em] text-rosepink-200 backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5 text-rosepink-300" />
              DISCOVER. CONNECT. FIND YOUR ROSE.
            </div>

            <h1 className="mt-5 font-serif text-4xl font-bold leading-[1.1] text-white sm:text-5xl lg:text-6xl">
              Discover the beautiful women around you.
            </h1>

            <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed text-rosepink-100/85 sm:text-base lg:mx-0">
              Welcome to <strong className="font-semibold text-white">MY ROSE</strong> — Akwa Ibom
              State&apos;s private, adult-only sanctuary for romantic connection and curated social
              discovery. Sign in on arrival to choose your location and meet your Rose.
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-4 text-xs text-rosepink-100/80 lg:justify-start">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 backdrop-blur-sm">
                <ShieldCheck className="h-4 w-4 text-rosepink-300" />
                Strictly 18+ Verified Adults
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 backdrop-blur-sm">
                <Lock className="h-4 w-4 text-rosepink-300" />
                Uyo • Eket • Ikot Ekpene • Oron
              </span>
            </div>
          </div>

          {/* Right Interactive 3D Flip Sign-In / Sign-Up Card */}
          <div className="lg:col-span-6">
            <div
              ref={stageRef}
              onPointerMove={handlePointerMove}
              onPointerLeave={resetTilt}
              className="mx-auto w-full max-w-md"
              style={{ perspective: '1800px' }}
            >
              {/* Mode Toggle Pill Floating Above the 3D Card */}
              <div className="mb-4 flex items-center justify-between rounded-full border border-white/15 bg-white/10 p-1 backdrop-blur-md">
                <button
                  type="button"
                  onClick={() => flipTo('signin')}
                  className={`flex-1 rounded-full py-2 text-xs font-semibold tracking-wide transition-all duration-300 ${
                    !isFlipped
                      ? 'bg-white text-burgundy-800 shadow-md'
                      : 'text-rosepink-100 hover:text-white'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => flipTo('signup')}
                  className={`flex-1 rounded-full py-2 text-xs font-semibold tracking-wide transition-all duration-300 ${
                    isFlipped
                      ? 'bg-white text-burgundy-800 shadow-md'
                      : 'text-rosepink-100 hover:text-white'
                  }`}
                >
                  Create 18+ Account
                </button>
              </div>

              {/* 3D Tilt Wrapper */}
              <div
                style={{
                  transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
                  transformStyle: 'preserve-3d',
                  transition: 'transform 180ms ease-out',
                }}
              >
                {/* 3D Revolving Inner Container (0deg = Sign In, 180deg = Sign Up) */}
                <div
                  className="relative w-full"
                  style={{
                    transform: isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
                    transformStyle: 'preserve-3d',
                    transition: 'transform 820ms cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                >
                  {/* ==========================================================
                      FRONT 3D FACE: SIGN IN + GOOGLE AUTH
                     ========================================================== */}
                  <div
                    className={`${
                      isFlipped ? 'pointer-events-none invisible absolute inset-0' : 'relative'
                    } overflow-hidden rounded-3xl border border-rosepink-200/40 bg-[#FCF9F8]/95 p-6 shadow-[0_28px_70px_-12px_rgba(0,0,0,0.65)] backdrop-blur-xl sm:p-8`}
                    style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}
                  >
                    {/* Specular Rose-Gold Glare Layer */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 opacity-45"
                      style={{
                        background: `radial-gradient(circle at ${tilt.glareX}% ${tilt.glareY}%, rgba(245, 188, 206, 0.42), transparent 60%)`,
                      }}
                    />

                    <div className="relative z-10">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <img
                            src="/icons/icon-192.png"
                            alt="My Rose"
                            className="h-10 w-10 rounded-2xl object-cover shadow-md"
                          />
                          <div>
                            <span className="block text-[10px] font-bold uppercase tracking-[0.22em] text-burgundy-700">
                              Arrival Sign-In Wall
                            </span>
                            <h2 className="font-serif text-2xl font-bold text-charcoal sm:text-3xl">
                              {subView === 'default' ? 'Enter MY ROSE' : 'Recover Password'}
                            </h2>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => flipTo('signup')}
                          title="Flip card in 3D to Sign Up"
                          className="inline-flex items-center gap-1 rounded-full border border-burgundy-200 bg-burgundy-50 px-3 py-1.5 text-[11px] font-semibold text-burgundy-700 hover:bg-burgundy-100"
                        >
                          <RotateCw className="h-3 w-3" />
                          Sign Up
                        </button>
                      </div>

                      {error && !isFlipped && (
                        <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800">
                          {error}
                        </div>
                      )}

                      {infoMessage && !isFlipped && (
                        <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
                          {infoMessage}
                        </div>
                      )}

                      {subView === 'default' && (
                        <>
                          {/* Google OAuth Button */}
                          <a
                            href={googleHref}
                            className="mt-5 flex w-full items-center justify-center gap-3 rounded-2xl border border-[#E2D2D6] bg-white px-5 py-3.5 text-sm font-semibold text-charcoal shadow-sm transition-all hover:-translate-y-0.5 hover:border-burgundy-400 hover:shadow-md"
                          >
                            <GoogleIcon />
                            Continue with Google
                          </a>

                          <div className="my-5 flex items-center gap-3 text-[11px] uppercase tracking-widest text-charcoal-muted">
                            <span className="h-px flex-1 bg-[#E5D7DA]" />
                            <span>or sign in with email</span>
                            <span className="h-px flex-1 bg-[#E5D7DA]" />
                          </div>

                          <form onSubmit={handleSignIn} className="space-y-3.5">
                            <div>
                              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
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
                                <label className="text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                                  Password
                                </label>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setError(null);
                                    setSubView('forgot_request');
                                  }}
                                  className="text-xs font-medium text-burgundy-700 hover:underline"
                                >
                                  Forgot password?
                                </button>
                              </div>
                              <input
                                type="password"
                                required
                                value={loginPassword}
                                onChange={(e) => setLoginPassword(e.target.value)}
                                placeholder="Enter your password"
                                className="input-rose"
                              />
                            </div>

                            <button
                              type="submit"
                              disabled={loading}
                              className="btn-burgundy w-full py-3.5 shadow-rose-lg"
                            >
                              <Lock className="h-4 w-4" />
                              {loading ? 'Signing In...' : 'Sign In & Choose Location'}
                              <ArrowRight className="h-4 w-4" />
                            </button>
                          </form>

                          <div className="mt-5 text-center">
                            <button
                              type="button"
                              onClick={() => flipTo('signup')}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-burgundy-700 hover:underline"
                            >
                              <RotateCw className="h-3.5 w-3.5" />
                              Don&apos;t have an account? Flip in 3D to Register
                            </button>
                          </div>

                          {/* Seeded Demo Quick-Fill */}
                          <details className="mt-4 rounded-2xl border border-[#EFE4E6] bg-white/80 p-3 text-xs">
                            <summary className="cursor-pointer font-semibold text-charcoal">
                              Quick Test Accounts (1-Click Fill)
                            </summary>
                            <div className="mt-2.5 grid gap-1.5 text-left">
                              <button
                                type="button"
                                onClick={() =>
                                  fillDemo('chidi.ph@myrose.ng', 'CustomerRose!2026')
                                }
                                className="rounded-xl border border-[#E5D7DA] bg-warmwhite px-3 py-2 text-xs hover:border-burgundy-500"
                              >
                                <strong className="text-charcoal">Customer (Location → Splash → Paywall):</strong>{' '}
                                chidi.ph@myrose.ng
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  fillDemo('ekanem.customer@myrose.ng', 'CustomerRose!2026')
                                }
                                className="rounded-xl border border-[#E5D7DA] bg-warmwhite px-3 py-2 text-xs hover:border-burgundy-500"
                              >
                                <strong className="text-charcoal">Customer (Active 24h Pass):</strong>{' '}
                                ekanem.customer@myrose.ng
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  fillDemo('artistryreclaimed@gmail.com', 'MyRoseAdmin!2026')
                                }
                                className="rounded-xl border border-[#E5D7DA] bg-warmwhite px-3 py-2 text-xs hover:border-burgundy-500"
                              >
                                <strong className="text-charcoal">Administrator:</strong>{' '}
                                artistryreclaimed@gmail.com
                              </button>
                            </div>
                          </details>
                        </>
                      )}

                      {subView === 'forgot_request' && (
                        <form onSubmit={handleRequestPasswordReset} className="mt-5 space-y-4">
                          <p className="text-xs text-charcoal-secondary">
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
                          <button type="submit" disabled={loading} className="btn-burgundy w-full py-3">
                            <KeyRound className="h-4 w-4" />
                            {loading ? 'Sending...' : 'Send Recovery Code'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setSubView('default')}
                            className="block w-full text-center text-xs text-charcoal-muted hover:text-burgundy-700"
                          >
                            ← Back to Sign In
                          </button>
                        </form>
                      )}

                      {subView === 'forgot_confirm' && (
                        <form onSubmit={handleConfirmPasswordReset} className="mt-5 space-y-3.5">
                          {sandboxOtp && (
                            <div className="rounded-xl bg-burgundy-50 p-3 text-xs text-burgundy-900">
                              Sandbox Recovery Code:{' '}
                              <strong className="font-mono">{sandboxOtp}</strong>
                            </div>
                          )}
                          <input
                            type="text"
                            required
                            value={otpCode}
                            onChange={(e) => setOtpCode(e.target.value)}
                            placeholder="6-digit recovery code"
                            className="input-rose font-mono tracking-widest"
                          />
                          <input
                            type="password"
                            required
                            minLength={8}
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            placeholder="New password (8+ chars)"
                            className="input-rose"
                          />
                          <button type="submit" disabled={loading} className="btn-burgundy w-full py-3">
                            Reset Password
                          </button>
                        </form>
                      )}
                    </div>
                  </div>

                  {/* ==========================================================
                      BACK 3D FACE: SIGN UP / REGISTER + GOOGLE AUTH
                     ========================================================== */}
                  <div
                    className={`${
                      !isFlipped ? 'pointer-events-none invisible absolute inset-0' : 'relative'
                    } overflow-hidden rounded-3xl border border-rosepink-200/40 bg-[#FCF9F8]/95 p-6 shadow-[0_28px_70px_-12px_rgba(0,0,0,0.65)] backdrop-blur-xl sm:p-8`}
                    style={{
                      transform: 'rotateY(180deg)',
                      backfaceVisibility: 'hidden',
                      WebkitBackfaceVisibility: 'hidden',
                    }}
                  >
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 opacity-45"
                      style={{
                        background: `radial-gradient(circle at ${tilt.glareX}% ${tilt.glareY}%, rgba(245, 188, 206, 0.42), transparent 60%)`,
                      }}
                    />

                    <div className="relative z-10">
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="block text-[10px] font-bold uppercase tracking-[0.22em] text-burgundy-700">
                            Adults 18+ Registration
                          </span>
                          <h2 className="font-serif text-2xl font-bold text-charcoal sm:text-3xl">
                            {subView === 'verify_otp' ? 'Confirm Your Email' : 'Join MY ROSE'}
                          </h2>
                        </div>

                        <button
                          type="button"
                          onClick={() => flipTo('signin')}
                          className="inline-flex items-center gap-1 rounded-full border border-burgundy-200 bg-burgundy-50 px-3 py-1.5 text-[11px] font-semibold text-burgundy-700 hover:bg-burgundy-100"
                        >
                          <RotateCw className="h-3 w-3" />
                          Sign In
                        </button>
                      </div>

                      {error && isFlipped && (
                        <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800">
                          {error}
                        </div>
                      )}

                      {subView !== 'verify_otp' ? (
                        <>
                          <a
                            href={googleHref}
                            className="mt-4 flex w-full items-center justify-center gap-3 rounded-2xl border border-[#E2D2D6] bg-white px-5 py-3 text-sm font-semibold text-charcoal shadow-sm transition-all hover:-translate-y-0.5 hover:border-burgundy-400 hover:shadow-md"
                          >
                            <GoogleIcon />
                            Sign Up with Google
                          </a>

                          <div className="my-4 flex items-center gap-3 text-[11px] uppercase tracking-widest text-charcoal-muted">
                            <span className="h-px flex-1 bg-[#E5D7DA]" />
                            <span>or register with email</span>
                            <span className="h-px flex-1 bg-[#E5D7DA]" />
                          </div>

                          <form onSubmit={handleSignUp} className="space-y-3">
                            <div className="grid gap-3 sm:grid-cols-2">
                              <input
                                type="text"
                                required
                                value={fullName}
                                onChange={(e) => setFullName(e.target.value)}
                                placeholder="Full Name"
                                className="input-rose py-2.5"
                              />
                              <input
                                type="email"
                                required
                                value={regEmail}
                                onChange={(e) => setRegEmail(e.target.value)}
                                placeholder="Email Address"
                                className="input-rose py-2.5"
                              />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                              <div>
                                <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-charcoal-secondary">
                                  Birth Date (18+)
                                </label>
                                <input
                                  type="date"
                                  required
                                  value={dateOfBirth}
                                  max={new Date(Date.now() - 18 * 365.25 * 86_400_000)
                                    .toISOString()
                                    .slice(0, 10)}
                                  onChange={(e) => setDateOfBirth(e.target.value)}
                                  className="input-rose py-2 text-xs"
                                />
                              </div>

                              <div>
                                <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-charcoal-secondary">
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

                            <div className="grid gap-3 sm:grid-cols-2">
                              <select
                                value={preferredLocation}
                                onChange={(e) => setPreferredLocation(e.target.value)}
                                aria-label="Preferred location"
                                className="input-rose py-2.5 text-xs"
                              >
                                <optgroup label="Akwa Ibom State">
                                  {akwaIbomLocs.map((l) => (
                                    <option key={l.id} value={`${l.town}, ${l.state}`}>
                                      {l.town}, {l.state}
                                    </option>
                                  ))}
                                </optgroup>
                                <optgroup label="Other Nigeria">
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
                                className="input-rose py-2.5"
                              />
                            </div>

                            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#EFE4E6] bg-white p-3 text-[11px] leading-snug text-charcoal-secondary">
                              <input
                                type="checkbox"
                                checked={confirmAdult}
                                onChange={(e) => setConfirmAdult(e.target.checked)}
                                className="mt-0.5 h-4 w-4 rounded border-burgundy-300 text-burgundy-700"
                              />
                              <span>
                                I confirm I am at least <strong>18 years old</strong> and accept the{' '}
                                <Link href="/terms" className="font-semibold text-burgundy-700 underline">
                                  Terms
                                </Link>{' '}
                                &amp;{' '}
                                <Link href="/privacy" className="font-semibold text-burgundy-700 underline">
                                  Privacy Policy
                                </Link>
                                .
                              </span>
                            </label>

                            <button
                              type="submit"
                              disabled={loading}
                              className="btn-burgundy w-full py-3.5 shadow-rose-lg"
                            >
                              {loading ? 'Creating Account...' : 'Create Account & Continue'}
                              <ArrowRight className="h-4 w-4" />
                            </button>
                          </form>
                        </>
                      ) : (
                        <form onSubmit={handleVerifyInlineOtp} className="mt-5 space-y-4">
                          <div className="flex items-center gap-2.5 rounded-2xl bg-burgundy-50 p-3.5 text-xs text-burgundy-900">
                            <MailCheck className="h-5 w-5 shrink-0 text-burgundy-700" />
                            <span>
                              Enter the 6-digit verification code sent to{' '}
                              <strong>{regEmail}</strong>.
                            </span>
                          </div>

                          {sandboxOtp && (
                            <div className="rounded-xl border border-burgundy-200 bg-white p-3 text-xs text-charcoal">
                              Sandbox Mail Preview Code:{' '}
                              <button
                                type="button"
                                onClick={() => setOtpCode(sandboxOtp)}
                                className="font-mono font-bold text-burgundy-700 underline"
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
                            onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                            placeholder="000000"
                            className="input-rose text-center font-mono text-xl tracking-[0.35em]"
                          />

                          <button type="submit" disabled={loading} className="btn-burgundy w-full py-3.5">
                            <CheckCircle2 className="h-4 w-4" />
                            {loading ? 'Verifying...' : 'Confirm & Select My Location'}
                          </button>

                          <button
                            type="button"
                            onClick={async () => {
                              const r = await fetch('/api/auth/verify-email', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ action: 'resend', email: regEmail }),
                              });
                              const d = await r.json();
                              if (d.sandboxOtpPreview) {
                                setSandboxOtp(d.sandboxOtpPreview);
                                setOtpCode(d.sandboxOtpPreview);
                              }
                            }}
                            className="mx-auto flex items-center gap-1 text-xs font-semibold text-burgundy-700 hover:underline"
                          >
                            <RefreshCw className="h-3 w-3" />
                            Resend code
                          </button>
                        </form>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Subtle Portal Links Underneath the 3D Card */}
              <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-rosepink-100/80">
                <Link href="/member/register" className="hover:text-white hover:underline">
                  Invited Female Member Portal →
                </Link>
                <span>•</span>
                <Link href="/admin/login" className="hover:text-white hover:underline">
                  Admin Sign-In
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
