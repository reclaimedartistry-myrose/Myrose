'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LogOut, ShieldCheck } from '@/components/PremiumIcons';
import { RoseSplashScreen } from '@/components/RoseSplashScreen';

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

const SIGNAL_WAVE_DELAYS = ['0s', '0.8s', '1.6s', '2.4s'];

export function MinimalRoseCanvas({
  isSignedIn,
  hasActivePass,
  isAdmin,
  userName,
}: MinimalRoseCanvasProps) {
  const router = useRouter();
  const [entering, setEntering] = useState(false);
  const [burstKey, setBurstKey] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [tilt, setTilt] = useState({ x: 0, y: 0, px: 0, py: 0 });

  const destination = !isSignedIn
    ? '/login'
    : hasActivePass || isAdmin
      ? '/discover'
      : '/membership/paywall';

  const accessibleStageLabel = !isSignedIn
    ? 'Open sign in and registration'
    : hasActivePass || isAdmin
      ? 'Open approved Roses'
      : 'Open 24-hour membership pass';

  useEffect(() => {
    router.prefetch(destination);
  }, [destination, router]);

  const handleActivate = (e: React.MouseEvent) => {
    e.preventDefault();
    if (entering) return;
    setBurstKey((k) => k + 1);
    setEntering(true);
    window.setTimeout(() => {
      router.push(destination);
    }, 420);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      x: Number((-ny * 12).toFixed(2)),
      y: Number((nx * 12).toFixed(2)),
      px: Number((nx * 20).toFixed(1)),
      py: Number((ny * 20).toFixed(1)),
    });
  };

  const handleSignOut = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.refresh();
  };

  return (
    <>
      <RoseSplashScreen visible={entering} />

      <div
        onPointerMove={handlePointerMove}
        onPointerLeave={() => {
          setTilt({ x: 0, y: 0, px: 0, py: 0 });
          setHovered(false);
        }}
        className="relative flex h-[100dvh] max-h-[100dvh] w-full max-w-[100vw] touch-none select-none flex-col items-center justify-center overflow-hidden bg-[#050103] px-6"
      >
        {/* Subtle Drifting Ruby Light Motes */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden transition-transform duration-500 ease-out"
          style={{
            transform: `translate3d(${-tilt.px * 0.5}px, ${-tilt.py * 0.5}px, 0)`,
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

        {/* Whisper-quiet corner controls only when signed in */}
        {isSignedIn && (
          <div className="fixed right-3.5 top-3.5 z-20 flex items-center gap-2 text-[11px] font-medium text-white/50 transition-opacity hover:text-white/90 sm:right-5 sm:top-5">
            {userName && <span className="hidden sm:inline">{userName}</span>}
            {isAdmin && (
              <Link
                href="/admin"
                className="inline-flex items-center gap-1 rounded-full border border-white/12 bg-white/5 px-3 py-1 text-white/80 transition hover:scale-105 hover:border-[#F43F6E]/50 hover:text-white active:scale-95"
              >
                <ShieldCheck className="h-3 w-3 text-[#F43F6E]" />
                Admin
              </Link>
            )}
            <button
              type="button"
              onClick={handleSignOut}
              title="Sign out"
              className="inline-flex items-center gap-1 rounded-full border border-white/12 bg-white/5 px-3 py-1 text-white/65 transition hover:scale-105 hover:border-white/25 hover:text-white active:scale-95"
            >
              <LogOut className="h-3 w-3" />
              Sign out
            </button>
          </div>
        )}

        {/* Signal-Emitting Center Rose — Zero Write-Up Underneath */}
        <a
          href={destination}
          onClick={handleActivate}
          onPointerEnter={() => setHovered(true)}
          onPointerLeave={() => setHovered(false)}
          aria-label={accessibleStageLabel}
          className="group relative z-10 flex cursor-pointer items-center justify-center rounded-full p-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F43F6E]"
        >
          {/* Living Heartbeat Crimson Core Beacon */}
          <span
            aria-hidden="true"
            className="rose-signal-core pointer-events-none absolute -inset-6 sm:-inset-10"
          />

          {/* 4 Staggered Concentric Electromagnetic Signal Waves Radiating Outward */}
          {SIGNAL_WAVE_DELAYS.map((delay) => (
            <span
              key={delay}
              aria-hidden="true"
              className="rose-signal-wave pointer-events-none absolute inset-4 sm:inset-6"
              style={{ animationDelay: delay }}
            />
          ))}

          {/* Instant Tap / Click Signal Shockwave */}
          {burstKey > 0 && (
            <span
              key={`burst-${burstKey}`}
              aria-hidden="true"
              className="rose-signal-burst pointer-events-none absolute inset-4 sm:inset-6"
            />
          )}

          {/* Authentic Transparent Rose with Living Heartbeat Pulse */}
          <div className="animate-rose-heartbeat relative z-10">
            <div
              className="relative transition-transform duration-300 ease-out group-hover:scale-[1.07] group-active:scale-[0.93]"
              style={{
                transform: `perspective(900px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg) scale(${
                  hovered ? 1.03 : 1
                })`,
              }}
            >
              <img
                src="/images/center-rose.webp?v=3"
                alt="My Rose"
                draggable={false}
                className="h-56 w-56 object-contain drop-shadow-[0_22px_52px_rgba(225,29,72,0.58)] transition-all duration-300 group-hover:brightness-110 sm:h-80 sm:w-80 md:h-96 md:w-96"
              />
            </div>
          </div>
        </a>
      </div>
    </>
  );
}
