'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LogOut, ShieldCheck, Sparkles } from 'lucide-react';

interface MinimalRoseCanvasProps {
  isSignedIn: boolean;
  hasActivePass: boolean;
  isAdmin: boolean;
  userName?: string | null;
}

const AMBIENT_MOTES = [
  { left: '16%', top: '24%', size: 3, dur: '5.8s', delay: '0s' },
  { left: '24%', top: '68%', size: 4, dur: '7.1s', delay: '1.1s' },
  { left: '34%', top: '18%', size: 2.5, dur: '6.4s', delay: '0.6s' },
  { left: '68%', top: '22%', size: 3.5, dur: '6.9s', delay: '1.7s' },
  { left: '78%', top: '64%', size: 4, dur: '5.5s', delay: '0.3s' },
  { left: '84%', top: '34%', size: 2.5, dur: '7.6s', delay: '2.2s' },
  { left: '42%', top: '80%', size: 3, dur: '6.2s', delay: '1.4s' },
  { left: '61%', top: '76%', size: 3, dur: '6.8s', delay: '0.9s' },
  { left: '14%', top: '48%', size: 2.5, dur: '7.3s', delay: '1.9s' },
  { left: '86%', top: '52%', size: 3, dur: '6.0s', delay: '2.6s' },
];

export function MinimalRoseCanvas({
  isSignedIn,
  hasActivePass,
  isAdmin,
  userName,
}: MinimalRoseCanvasProps) {
  const router = useRouter();
  const [entering, setEntering] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [tilt, setTilt] = useState({ x: 0, y: 0, px: 0, py: 0 });

  // Unauthenticated -> /login; Signed-in without paid 3k pass -> /membership/paywall; Paid pass -> /discover
  const destination = !isSignedIn
    ? '/login'
    : hasActivePass
      ? '/discover'
      : '/membership/paywall';

  const ctaLabel = isSignedIn ? 'Click here to pick a rose' : 'Click here to find a rose';

  const handleActivate = (e: React.MouseEvent) => {
    e.preventDefault();
    if (entering) return;
    setEntering(true);
    window.setTimeout(() => {
      router.push(destination);
    }, 360);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      x: Number((-ny * 13).toFixed(2)),
      y: Number((nx * 13).toFixed(2)),
      px: Number((nx * 24).toFixed(1)),
      py: Number((ny * 24).toFixed(1)),
    });
  };

  const handleSignOut = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.refresh();
  };

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={() => {
        setTilt({ x: 0, y: 0, px: 0, py: 0 });
        setHovered(false);
      }}
      className="relative flex min-h-[100dvh] w-full select-none flex-col items-center justify-center overflow-hidden bg-black px-6"
    >
      {/* Subtle Drifting Ruby Light Motes Responding to Pointer Parallax */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-transform duration-500 ease-out"
        style={{
          transform: `translate3d(${-tilt.px * 0.6}px, ${-tilt.py * 0.6}px, 0)`,
        }}
      >
        {AMBIENT_MOTES.map((m, idx) => (
          <span
            key={idx}
            className="animate-mote-float absolute rounded-full bg-[#FB7196] shadow-[0_0_10px_#E11D48]"
            style={
              {
                left: m.left,
                top: m.top,
                width: `${m.size}px`,
                height: `${m.size}px`,
                '--mote-dur': m.dur,
                animationDelay: m.delay,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      {/* Whisper-quiet corner controls only when signed in, keeping the blank canvas pure */}
      {isSignedIn && (
        <div className="fixed right-5 top-5 z-20 flex items-center gap-2.5 text-[11px] font-medium text-white/40 transition-opacity hover:text-white/90">
          {userName && <span className="hidden sm:inline">{userName}</span>}
          {isAdmin && (
            <Link
              href="/admin"
              className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-white/75 transition hover:scale-105 hover:border-[#F43F6E]/50 hover:text-white active:scale-95"
            >
              <ShieldCheck className="h-3 w-3 text-[#F43F6E]" />
              Admin
            </Link>
          )}
          <button
            type="button"
            onClick={handleSignOut}
            title="Sign out"
            className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-white/60 transition hover:scale-105 hover:border-white/25 hover:text-white active:scale-95"
          >
            <LogOut className="h-3 w-3" />
            Sign out
          </button>
        </div>
      )}

      {/* Parallax Breathing Crimson Aura Behind the Center Rose */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute h-[440px] w-[440px] rounded-full transition-all duration-700 ${
          entering
            ? 'scale-[1.7] opacity-60'
            : hovered
              ? 'scale-115 opacity-40'
              : 'scale-100 opacity-24'
        }`}
        style={{
          transform: `translate3d(${tilt.px}px, ${tilt.py}px, 0) scale(${
            entering ? 1.65 : hovered ? 1.12 : 1
          })`,
          background:
            'radial-gradient(circle, rgba(212, 22, 72, 0.42) 0%, rgba(120, 11, 41, 0.14) 44%, rgba(0, 0, 0, 0) 72%)',
        }}
      />

      {/* Concentric Hover & Click Ripple Rings */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute h-72 w-72 rounded-full border border-[#F43F6E]/25 transition-all duration-700 sm:h-88 sm:w-88 ${
          entering
            ? 'scale-150 opacity-0'
            : hovered
              ? 'scale-110 opacity-100'
              : 'scale-90 opacity-0'
        }`}
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute h-88 w-88 rounded-full border border-[#FDA4BA]/12 transition-all duration-1000 sm:h-[420px] sm:w-[420px] ${
          entering
            ? 'scale-[1.65] opacity-0'
            : hovered
              ? 'scale-105 opacity-100'
              : 'scale-90 opacity-0'
        }`}
      />

      {/* Interactive Center Rose + CTA */}
      <a
        href={destination}
        onClick={handleActivate}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
        aria-label={ctaLabel}
        className={`group relative z-10 flex flex-col items-center text-center focus:outline-none transition-all duration-500 ${
          entering ? 'scale-115 opacity-0' : 'scale-100 opacity-100'
        }`}
      >
        <div className="animate-rose-float">
          <div
            className="relative transition-transform duration-300 ease-out group-hover:scale-[1.06] group-active:scale-[0.95]"
            style={{
              transform: `perspective(900px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
            }}
          >
            <img
              src="/images/center-rose.webp"
              alt="My Rose"
              className="h-64 w-64 object-contain mix-blend-lighten transition-all duration-500 group-hover:brightness-110 sm:h-80 sm:w-80 md:h-96 md:w-96"
              style={{
                WebkitMaskImage:
                  'radial-gradient(circle, rgba(0,0,0,1) 58%, rgba(0,0,0,0) 98%)',
                maskImage: 'radial-gradient(circle, rgba(0,0,0,1) 58%, rgba(0,0,0,0) 98%)',
              }}
            />
          </div>
        </div>

        {/* Interactive Shimmer & Glow Pill CTA */}
        <span className="relative mt-4 inline-flex items-center gap-2 overflow-hidden rounded-full border border-white/18 bg-white/[0.04] px-7 py-3 text-sm font-medium tracking-[-0.01em] text-[#FFF0F4]/92 backdrop-blur-md transition-all duration-300 group-hover:-translate-y-0.5 group-hover:border-[#F43F6E]/70 group-hover:bg-[#C81444]/30 group-hover:text-white group-hover:shadow-[0_0_34px_rgba(225,29,72,0.45)] group-active:translate-y-0 group-active:scale-95">
          <Sparkles className="h-3.5 w-3.5 text-[#FB7196] transition-transform duration-300 group-hover:rotate-12 group-hover:scale-110" />
          <span>{ctaLabel}</span>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -translate-x-full skew-x-[-18deg] bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 group-hover:translate-x-full"
          />
        </span>
      </a>
    </div>
  );
}
