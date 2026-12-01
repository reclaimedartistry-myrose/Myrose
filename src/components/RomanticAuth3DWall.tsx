'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Loader2,
  Lock,
  RotateCw,
  ShieldCheck,
} from '@/components/PremiumIcons';
import { NIGERIAN_LOCATIONS } from '@/lib/locations-data';

type AuthFace = 'signin' | 'signup';
type SignInSubView = 'default' | 'forgot_request' | 'forgot_confirm' | 'verify_otp';

interface GoogleGsiCredentialResponse {
  credential?: string;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (config: {
            client_id: string;
            callback: (response: GoogleGsiCredentialResponse) => void;
            auto_select?: boolean;
            cancel_on_tap_outside?: boolean;
            context?: 'signin' | 'signup' | 'use';
            use_fedcm_for_prompt?: boolean;
          }) => void;
          prompt: () => void;
        };
      };
    };
  }
}

interface RomanticAuth3DWallProps {
  initialMode?: AuthFace;
  nextRedirect?: string | null;
  authError?: string | null;
  googleClientId?: string | null;
}

export function RomanticAuth3DWall({
  initialMode = 'signin',
  nextRedirect = null,
  authError = null,
  googleClientId = null,
}: RomanticAuth3DWallProps) {
  const router = useRouter();
  const [face, setFace] = useState<AuthFace>(initialMode);
  const [subView, setSubView] = useState<SignInSubView>('default');

  const cardContainerRef = useRef<HTMLDivElement | null>(null);
  const flipTimerRef = useRef<number | null>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [isFlipping, setIsFlipping] = useState(false);

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  const [fullName, setFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState('Male');
  const [preferredLocation, setPreferredLocation] = useState('Uyo, Akwa Ibom');
  const [confirmAdult, setConfirmAdult] = useState(false);

  const [pendingEmail, setPendingEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [sandboxOtp, setSandboxOtp] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(authError);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const akwaIbomLocs = NIGERIAN_LOCATIONS.filter((l) => l.isAkwaIbom);
  const otherLocs = NIGERIAN_LOCATIONS.filter((l) => !l.isAkwaIbom);
  const effectiveNext = nextRedirect && nextRedirect.startsWith('/') ? nextRedirect : '/';

  useEffect(() => {
    if (!googleClientId || typeof window === 'undefined') return;

    const handleGsiCredential = async (response: GoogleGsiCredentialResponse) => {
      if (!response?.credential) return;
      setError(null);
      setInfoMessage(null);
      setGoogleLoading(true);
      try {
        const res = await fetch('/api/auth/google/verify-token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            idToken: response.credential,
            next: effectiveNext,
          }),
        });
        const data = (await res.json()) as { ok?: boolean; redirectTo?: string; error?: string };
        if (!res.ok || !data.ok) {
          setError(data.error || 'Could not sign in with the selected Google account.');
          setGoogleLoading(false);
          return;
        }
        window.location.assign(data.redirectTo || '/membership/paywall');
      } catch {
        setError('Connection interrupted during Google sign-in. Please try again.');
        setGoogleLoading(false);
      }
    };

    const initGoogleDevicePicker = () => {
      if (!window.google?.accounts?.id) return;
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: handleGsiCredential,
        auto_select: false,
        cancel_on_tap_outside: true,
        context: face === 'signup' ? 'signup' : 'signin',
        use_fedcm_for_prompt: true,
      });
      window.google.accounts.id.prompt();
    };

    if (window.google?.accounts?.id) {
      initGoogleDevicePicker();
      return;
    }

    const existingScript = document.getElementById(
      'google-gsi-client-script'
    ) as HTMLScriptElement | null;
    if (existingScript) {
      existingScript.addEventListener('load', initGoogleDevicePicker);
      return () => existingScript.removeEventListener('load', initGoogleDevicePicker);
    }

    const script = document.createElement('script');
    script.id = 'google-gsi-client-script';
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = initGoogleDevicePicker;
    document.head.appendChild(script);
  }, [googleClientId, effectiveNext, face]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) return;
    if (!cardContainerRef.current) return;
    const rect = cardContainerRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((-ny * 7).toFixed(2)),
      ry: Number((nx * 9).toFixed(2)),
    });
  };

  const handleMouseLeave = () => {
    setTilt({ rx: 0, ry: 0 });
  };

  const flipTo = (target: AuthFace) => {
    if (target === face) return;
    if (flipTimerRef.current) {
      window.clearTimeout(flipTimerRef.current);
    }
    setIsFlipping(true);
    setError(null);
    setInfoMessage(null);
    setSubView('default');
    setFace(target);
    flipTimerRef.current = window.setTimeout(() => {
      setIsFlipping(false);
    }, 720);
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
        redirectTo?: string;
        emailVerified?: boolean;
      };

      if (!res.ok || !data.ok) {
        setError(data.error || 'Invalid email or password.');
        setLoading(false);
        return;
      }

      if (data.emailVerified === false) {
        setPendingEmail(loginEmail.toLowerCase().trim());
        await fetch('/api/auth/verify-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'send', email: loginEmail }),
        })
          .then((r) => r.json())
          .then((d: { sandboxOtpPreview?: string }) => {
            if (d.sandboxOtpPreview) setSandboxOtp(d.sandboxOtpPreview);
          })
          .catch(() => {});
        setSubView('verify_otp');
        setInfoMessage('Please verify your 6-digit email code to continue.');
        setLoading(false);
        return;
      }

      const target =
        effectiveNext !== '/' ? effectiveNext : data.redirectTo || '/membership/paywall';
      window.location.assign(target);
    } catch {
      setError('Connection error while signing in. Please try again.');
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

      router.push(effectiveNext !== '/' ? effectiveNext : data.redirectTo || '/');
      router.refresh();
    } catch {
      setError('Could not verify code. Please try again.');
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
        error?: string;
        message?: string;
        sandboxOtpPreview?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error || 'Could not send reset code.');
        setLoading(false);
        return;
      }
      setPendingEmail(loginEmail.toLowerCase().trim());
      if (data.sandboxOtpPreview) setSandboxOtp(data.sandboxOtpPreview);
      setInfoMessage(data.message || 'Check your email for a 6-digit recovery code.');
      setSubView('forgot_confirm');
      setLoading(false);
    } catch {
      setError('Network error sending recovery code.');
      setLoading(false);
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
          email: pendingEmail,
          code: otpCode,
          newPassword,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; message?: string };
      if (!res.ok || !data.ok) {
        setError(data.error || 'Unable to reset password.');
        setLoading(false);
        return;
      }
      setInfoMessage('Password updated. Sign in with your new password.');
      setSubView('default');
      setOtpCode('');
      setNewPassword('');
      setLoading(false);
    } catch {
      setError('Network error resetting password.');
      setLoading(false);
    }
  };

  const fillDemo = (email: string, pass: string) => {
    setFace('signin');
    setSubView('default');
    setLoginEmail(email);
    setLoginPassword(pass);
    setError(null);
  };

  const isFlipped = face === 'signup';

  return (
    <section className="mx-auto max-w-5xl px-3 pb-3 pt-1.5 sm:px-6 sm:pb-8 sm:pt-3">
      {/* Single clean stage on mobile (fits locked mobile screen); 2-column velvet stage on desktop */}
      <div
        data-reveal="up"
        className="velvet-stage relative overflow-hidden rounded-3xl px-3.5 py-3.5 sm:rounded-[32px] sm:px-8 sm:py-9"
      >
        <div className="relative z-10">
          {/* Top Mode Bar — Never wraps awkwardly on narrow screens */}
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-[10px] font-semibold uppercase tracking-[0.1em] text-white/90 sm:text-[11px]">
                PRIVATE ACCESS
              </p>
              <p className="truncate text-[10px] font-medium text-[#FFD4E0]/80 sm:text-[11px]">
                AKWA IBOM • 18+ VERIFIED
              </p>
            </div>

            <div className="inline-flex shrink-0 items-center rounded-full border border-white/20 bg-black/30 p-0.5 backdrop-blur-md sm:p-1">
              <button
                type="button"
                onClick={() => flipTo('signin')}
                className={`whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-semibold transition ${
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
                className={`whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                  isFlipped
                    ? 'bg-gradient-to-b from-[#FF4777] to-[#C81444] text-white shadow'
                    : 'text-[#FFD4E0]/75 hover:text-white'
                }`}
              >
                Register
              </button>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-1 items-center gap-3.5 sm:mt-7 sm:gap-6 lg:grid-cols-12 lg:gap-8">
            {/* Signal-Emitting Rose Stage Trigger — Zero Write-Up Underneath */}
            <div className="flex min-w-0 items-center justify-center lg:col-span-5">
              <button
                type="button"
                onClick={() => {
                  const activeSubmit = cardContainerRef.current?.querySelector<HTMLButtonElement>(
                    isFlipped
                      ? '.auth-flip-face-back button[type="submit"]'
                      : '.auth-flip-face-front button[type="submit"]'
                  );
                  if (
                    (!isFlipped && loginEmail && loginPassword) ||
                    (isFlipped && fullName && regEmail && dateOfBirth && regPassword)
                  ) {
                    activeSubmit?.click();
                    return;
                  }
                  flipTo(isFlipped ? 'signin' : 'signup');
                }}
                aria-label={isFlipped ? 'Continue or flip to Sign In' : 'Continue or flip to Register'}
                className="group relative flex cursor-pointer items-center justify-center rounded-full p-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F43F6E]"
              >
                <span
                  aria-hidden="true"
                  className="rose-signal-core pointer-events-none absolute -inset-3 sm:-inset-5"
                />
                {['0s', '1.05s', '2.1s'].map((delay) => (
                  <span
                    key={delay}
                    aria-hidden="true"
                    className="rose-signal-wave pointer-events-none absolute inset-2 sm:inset-4"
                    style={{ animationDelay: delay }}
                  />
                ))}
                <div className="animate-rose-heartbeat relative z-10 h-16 w-16 sm:h-28 sm:w-28 lg:h-44 lg:w-44">
                  <img
                    src="/images/center-rose.webp?v=3"
                    alt="My Rose"
                    draggable={false}
                    className="h-full w-full object-contain drop-shadow-[0_16px_36px_rgba(244,63,110,0.52)] transition-transform duration-200 group-hover:scale-105 group-active:scale-95"
                  />
                </div>
              </button>
            </div>

            {/* Right: 3D Two-Sided Flip Auth Card (Sign In Front <-> Register Back) */}
            <div
              ref={cardContainerRef}
              onMouseMove={handleMouseMove}
              onMouseLeave={handleMouseLeave}
              className="auth-flip-scene min-w-0 lg:col-span-7"
            >
              <div
                className="auth-flip-card mx-auto w-full max-w-md"
                style={{
                  transform: `rotateX(${tilt.rx}deg) rotateY(${(isFlipped ? 180 : 0) + tilt.ry}deg) scale(${isFlipping ? 1.02 : 1})`,
                }}
              >
                {/* ================= FRONT FACE: SIGN IN / OTP / RECOVERY VIEW ================= */}
                <div
                  aria-hidden={isFlipped}
                  className={`auth-flip-face auth-flip-face-front ${
                    isFlipped && !isFlipping
                      ? 'pointer-events-none h-0 overflow-hidden opacity-0'
                      : 'pointer-events-auto'
                  }`}
                >
                  <div
                    className={`rounded-2xl border border-white/18 bg-black/35 p-4 backdrop-blur-md sm:velvet-card sm:rounded-[28px] sm:p-7 ${
                      isFlipping ? 'animate-auth-flip-glow' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="text-base font-semibold text-white sm:text-lg">
                          {subView === 'verify_otp'
                            ? 'Verify Email'
                            : subView === 'forgot_request' || subView === 'forgot_confirm'
                              ? 'Reset Password'
                              : 'Welcome Back'}
                        </h2>
                        <p className="mt-0.5 text-xs text-[#E2BEC8]">
                          {subView === 'default'
                            ? 'Sign in or flip card to register'
                            : 'Complete verification to continue'}
                        </p>
                      </div>

                      {subView === 'default' && (
                        <button
                          type="button"
                          onClick={() => flipTo('signup')}
                          className="velvet-pill group shrink-0 px-3 py-1.5 text-[11px]"
                        >
                          <RotateCw className="h-3 w-3 shrink-0 transition-transform duration-500 group-hover:rotate-180" />
                          <span>Flip to Register</span>
                        </button>
                      )}
                    </div>

                    {error && (
                      <div className="mt-3.5 rounded-2xl border border-rose-400/35 bg-rose-950/60 px-3.5 py-2.5 text-xs leading-relaxed text-rose-100">
                        {error}
                      </div>
                    )}

                    {infoMessage && (
                      <div className="mt-3.5 rounded-2xl border border-emerald-400/35 bg-emerald-950/50 px-3.5 py-2.5 text-xs leading-relaxed text-emerald-100">
                        {infoMessage}
                      </div>
                    )}

                    {subView === 'default' && (
                      <>
                        {/* Google Sign-In */}
                        <a
                          href={`/api/auth/google?next=${encodeURIComponent(effectiveNext)}`}
                          onClick={() => setGoogleLoading(true)}
                          className={`mt-4 flex w-full items-center justify-center gap-2.5 rounded-full border border-white/25 bg-white/95 px-4 py-3 text-xs font-semibold text-[#18040A] shadow-md transition hover:-translate-y-0.5 hover:bg-white active:scale-[0.98] ${
                            googleLoading ? 'pointer-events-none opacity-80' : ''
                          }`}
                        >
                          {googleLoading ? (
                            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#E11D48]" />
                          ) : (
                            <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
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
                          )}
                          <span>{googleLoading ? 'Connecting to Google...' : 'Continue with Google'}</span>
                        </a>

                        <div className="my-3.5 flex items-center gap-3">
                          <div className="h-px flex-1 bg-white/12" />
                          <span className="whitespace-nowrap text-[10px] font-medium uppercase tracking-[0.14em] text-[#E2BEC8]/70">
                            or email
                          </span>
                          <div className="h-px flex-1 bg-white/12" />
                        </div>

                        <form onSubmit={handleSignIn} className="space-y-3">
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
                            <div className="mb-1 flex items-center justify-between gap-2">
                              <label className="text-[11px] font-medium text-[#E2BEC8]">
                                Password
                              </label>
                              <button
                                type="button"
                                onClick={() => {
                                  setError(null);
                                  setSubView('forgot_request');
                                }}
                                className="whitespace-nowrap text-[11px] font-medium text-[#FDA4BA] hover:text-white"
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
                            <Lock className="h-3.5 w-3.5 shrink-0" />
                            <span>{loading ? 'Signing In...' : 'Sign In'}</span>
                            <ArrowRight className="h-3.5 w-3.5 shrink-0" />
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

                        {/* Discreet Quick-Fill Demo Accounts — Truncation-safe on narrow phones */}
                        <details className="mt-4 rounded-2xl border border-white/12 bg-black/30 p-3 text-xs">
                          <summary className="cursor-pointer select-none text-[11px] font-medium text-[#E2BEC8]">
                            Quick Test Accounts (1-Click Fill)
                          </summary>
                          <div className="mt-2.5 grid grid-cols-1 gap-2 text-left">
                            <button
                              type="button"
                              onClick={() =>
                                fillDemo('chidi.ph@myrose.ng', 'CustomerRose!2026')
                              }
                              className="flex min-w-0 flex-col rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-left transition hover:border-[#F43F6E]"
                            >
                              <span className="text-[11px] font-semibold text-white">
                                Customer (Rose → Paywall → Roses)
                              </span>
                              <span className="w-full truncate text-[11px] text-[#FFD4E0]/80">
                                chidi.ph@myrose.ng
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                fillDemo('ekanem.customer@myrose.ng', 'CustomerRose!2026')
                              }
                              className="flex min-w-0 flex-col rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-left transition hover:border-[#F43F6E]"
                            >
                              <span className="text-[11px] font-semibold text-white">
                                Customer (Active 24h Pass)
                              </span>
                              <span className="w-full truncate text-[11px] text-[#FFD4E0]/80">
                                ekanem.customer@myrose.ng
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                fillDemo('imaobong.member@myrose.ng', 'MemberRose!2026')
                              }
                              className="flex min-w-0 flex-col rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-left transition hover:border-[#F43F6E]"
                            >
                              <span className="text-[11px] font-semibold text-white">
                                Approved Rose (Dashboard, Upload &amp; Customer View)
                              </span>
                              <span className="w-full truncate text-[11px] text-[#FFD4E0]/80">
                                imaobong.member@myrose.ng
                              </span>
                            </button>
                          </div>
                        </details>
                      </>
                    )}

                    {subView === 'forgot_request' && (
                      <form onSubmit={handleRequestPasswordReset} className="mt-4 space-y-3.5">
                        <p className="text-xs leading-relaxed text-[#E2BEC8]">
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
                          {loading ? 'Sending...' : 'Send Recovery Code'}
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
                      <form onSubmit={handleConfirmPasswordReset} className="mt-4 space-y-3.5">
                        {sandboxOtp && (
                          <div className="rounded-xl border border-emerald-400/30 bg-emerald-950/50 p-3 text-xs text-emerald-100">
                            Recovery Code:{' '}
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
                          <KeyRound className="h-4 w-4 shrink-0" />
                          <span>{loading ? 'Updating...' : 'Save New Password'}</span>
                        </button>
                      </form>
                    )}

                    {subView === 'verify_otp' && (
                      <form onSubmit={handleVerifyOtp} className="mt-4 space-y-4">
                        <p className="break-words text-xs leading-relaxed text-[#E2BEC8]">
                          Enter the 6-digit verification code sent to{' '}
                          <strong className="text-white">{pendingEmail}</strong>.
                        </p>
                        {sandboxOtp && (
                          <div className="rounded-xl border border-emerald-400/30 bg-emerald-950/50 p-3 text-xs text-emerald-100">
                            Preview Code:{' '}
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
                          className="input-rose text-center font-mono text-xl tracking-[0.3em] sm:text-2xl"
                        />
                        <button
                          type="submit"
                          disabled={loading || otpCode.length < 6}
                          className="btn-burgundy w-full py-3.5"
                        >
                          <CheckCircle2 className="h-4 w-4 shrink-0" />
                          <span>{loading ? 'Verifying...' : 'Verify & Continue'}</span>
                        </button>
                      </form>
                    )}

                    {subView === 'default' && (
                      <div className="mt-4 border-t hairline-rose pt-3.5 text-center">
                        <button
                          type="button"
                          onClick={() => flipTo('signup')}
                          className="group inline-flex items-center gap-1.5 text-xs font-medium text-[#FFD4E0]/85 transition hover:text-white"
                        >
                          <span>New to MY ROSE?</span>
                          <span className="inline-flex items-center gap-1 font-semibold text-[#FDA4BA] underline underline-offset-4 group-hover:text-white">
                            Flip to Register
                            <RotateCw className="h-3.5 w-3.5 transition-transform duration-500 group-hover:rotate-180" />
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* ================= BACK FACE: CREATE 18+ ACCOUNT VIEW ================= */}
                <div
                  aria-hidden={!isFlipped}
                  className={`auth-flip-face auth-flip-face-back ${
                    !isFlipped && !isFlipping
                      ? 'pointer-events-none h-0 overflow-hidden opacity-0'
                      : 'pointer-events-auto'
                  }`}
                >
                  <div
                    className={`rounded-2xl border border-white/18 bg-black/35 p-4 backdrop-blur-md sm:velvet-card sm:rounded-[28px] sm:p-7 ${
                      isFlipping ? 'animate-auth-flip-glow' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="text-base font-semibold text-white sm:text-lg">
                          Create 18+ Account
                        </h2>
                        <p className="mt-0.5 text-xs text-[#E2BEC8]">
                          Join MY ROSE or flip card to sign in
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => flipTo('signin')}
                        className="velvet-pill group shrink-0 px-3 py-1.5 text-[11px]"
                      >
                        <RotateCw className="h-3 w-3 shrink-0 transition-transform duration-500 group-hover:-rotate-180" />
                        <span>Flip to Sign In</span>
                      </button>
                    </div>

                    {error && (
                      <div className="mt-3.5 rounded-2xl border border-rose-400/35 bg-rose-950/60 px-3.5 py-2.5 text-xs leading-relaxed text-rose-100">
                        {error}
                      </div>
                    )}

                    <a
                      href={`/api/auth/google?next=${encodeURIComponent(effectiveNext)}`}
                      onClick={() => setGoogleLoading(true)}
                      className={`mt-4 flex w-full items-center justify-center gap-2.5 rounded-full border border-white/25 bg-white/95 px-4 py-2.5 text-xs font-semibold text-[#18040A] shadow-md transition hover:-translate-y-0.5 hover:bg-white active:scale-[0.98] ${
                        googleLoading ? 'pointer-events-none opacity-80' : ''
                      }`}
                    >
                      {googleLoading ? (
                        <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#E11D48]" />
                      ) : (
                        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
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
                      )}
                      <span>{googleLoading ? 'Connecting to Google...' : 'Sign Up with Google'}</span>
                    </a>

                    <div className="my-3.5 flex items-center gap-3">
                      <div className="h-px flex-1 bg-white/12" />
                      <span className="whitespace-nowrap text-[10px] font-medium uppercase tracking-[0.12em] text-[#E2BEC8]/70">
                        or register with email
                      </span>
                      <div className="h-px flex-1 bg-white/12" />
                    </div>

                    <form onSubmit={handleSignUp} className="space-y-2.5">
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-2.5">
                        <input
                          type="text"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Full Name"
                          className="input-rose py-2 text-xs sm:py-2.5"
                        />
                        <input
                          type="email"
                          required
                          value={regEmail}
                          onChange={(e) => setRegEmail(e.target.value)}
                          placeholder="Email Address"
                          className="input-rose py-2 text-xs sm:py-2.5"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
                        <div className="min-w-0">
                          <label className="mb-1 block text-[10px] font-medium text-[#E2BEC8]">
                            Birth Date (18+)
                          </label>
                          <input
                            type="date"
                            required
                            value={dateOfBirth}
                            onChange={(e) => setDateOfBirth(e.target.value)}
                            className="input-rose py-1.5 text-xs sm:py-2"
                          />
                        </div>
                        <div className="min-w-0">
                          <label className="mb-1 block text-[10px] font-medium text-[#E2BEC8]">
                            Gender
                          </label>
                          <select
                            value={gender}
                            onChange={(e) => setGender(e.target.value)}
                            className="input-rose py-1.5 text-xs sm:py-2"
                          >
                            <option value="Male">Male</option>
                            <option value="Female">Female</option>
                            <option value="Prefer not to say">Prefer not to say</option>
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-2.5">
                        <select
                          value={preferredLocation}
                          onChange={(e) => setPreferredLocation(e.target.value)}
                          aria-label="Preferred Location"
                          className="input-rose py-2 text-xs sm:py-2.5"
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
                          className="input-rose py-2 text-xs sm:py-2.5"
                        />
                      </div>

                      <label className="flex cursor-pointer items-start gap-2 rounded-2xl border border-white/12 bg-black/25 p-2 text-[11px] leading-snug text-[#E2BEC8] sm:gap-2.5 sm:p-2.5">
                        <input
                          type="checkbox"
                          checked={confirmAdult}
                          onChange={(e) => setConfirmAdult(e.target.checked)}
                          required
                          className="mt-0.5 h-4 w-4 shrink-0 rounded border-white/30 accent-[#E11D48]"
                        />
                        <span>
                          I confirm I am at least <strong className="text-white">18 years old</strong>{' '}
                          and accept the{' '}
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
                        <ShieldCheck className="h-4 w-4 shrink-0" />
                        <span>{loading ? 'Creating Account...' : 'Create Account & Continue'}</span>
                      </button>
                    </form>

                    <div className="mt-4 border-t hairline-rose pt-3.5 text-center">
                      <button
                        type="button"
                        onClick={() => flipTo('signin')}
                        className="group inline-flex items-center gap-1.5 text-xs font-medium text-[#FFD4E0]/85 transition hover:text-white"
                      >
                        <span>Already registered?</span>
                        <span className="inline-flex items-center gap-1 font-semibold text-[#FDA4BA] underline underline-offset-4 group-hover:text-white">
                          Flip to Sign In
                          <RotateCw className="h-3.5 w-3.5 transition-transform duration-500 group-hover:-rotate-180" />
                        </span>
                      </button>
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
