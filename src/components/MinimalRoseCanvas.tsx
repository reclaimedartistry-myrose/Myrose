'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LogOut, ShieldCheck } from 'lucide-react';

interface MinimalRoseCanvasProps {
  isSignedIn: boolean;
  hasActivePass: boolean;
  isAdmin: boolean;
  userName?: string | null;
}

export function MinimalRoseCanvas({
  isSignedIn,
  hasActivePass,
  isAdmin,
  userName,
}: MinimalRoseCanvasProps) {
  const router = useRouter();
  const [entering, setEntering] = useState(false);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  const destination = !isSignedIn
    ? '/login'
    : hasActivePass || isAdmin
      ? '/discover'
      : '/membership/paywall';

  const ctaLabel = isSignedIn ? 'Click here to pick a rose' : 'Click here to find a rose';

  const handleActivate = (e: React.MouseEvent) => {
    e.preventDefault();
    if (entering) return;
    setEntering(true);
    setTimeout(() => {
      router.push(destination);
    }, 320);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      x: Number((-ny * 8).toFixed(2)),
      y: Number((nx * 8).toFixed(2)),
    });
  };

  const handleSignOut = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.refresh();
  };

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setTilt({ x: 0, y: 0 })}
      className="relative flex min-h-[100dvh] w-full select-none flex-col items-center justify-center overflow-hidden bg-black px-6"
    >
      {/* Whisper-quiet corner controls only when signed in, keeping the blank canvas pure */}
      {isSignedIn && (
        <div className="fixed right-5 top-5 z-20 flex items-center gap-3 text-[11px] font-medium text-white/35 transition-opacity hover:text-white/85">
          {userName && <span className="hidden sm:inline">{userName}</span>}
          {isAdmin && (
            <Link
              href="/admin"
              className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-white/70 hover:border-white/25 hover:text-white"
            >
              <ShieldCheck className="h-3 w-3 text-[#F43F6E]" />
              Admin
            </Link>
          )}
          <button
            type="button"
            onClick={handleSignOut}
            title="Sign out"
            className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-white/60 hover:border-white/25 hover:text-white"
          >
            <LogOut className="h-3 w-3" />
            Sign out
          </button>
        </div>
      )}

      {/* Soft ambient crimson aura behind the center rose */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute h-[420px] w-[420px] rounded-full transition-all duration-700 ${
          entering ? 'scale-150 opacity-45' : 'scale-100 opacity-25'
        }`}
        style={{
          background:
            'radial-gradient(circle, rgba(190, 18, 60, 0.36) 0%, rgba(110, 10, 35, 0.12) 42%, rgba(0, 0, 0, 0) 72%)',
        }}
      />

      {/* Interactive Center Rose + CTA */}
      <a
        href={destination}
        onClick={handleActivate}
        aria-label={ctaLabel}
        className={`group relative z-10 flex flex-col items-center text-center focus:outline-none transition-all duration-500 ${
          entering ? 'scale-105 opacity-0' : 'scale-100 opacity-100'
        }`}
      >
        <div
          className="relative transition-transform duration-300 ease-out group-hover:scale-[1.04] group-active:scale-[0.98]"
          style={{
            transform: `perspective(900px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
          }}
        >
          <img
            src="/images/center-rose.webp"
            alt="My Rose"
            className="h-64 w-64 object-contain mix-blend-lighten sm:h-80 sm:w-80 md:h-96 md:w-96"
            style={{
              WebkitMaskImage:
                'radial-gradient(circle, rgba(0,0,0,1) 58%, rgba(0,0,0,0) 98%)',
              maskImage: 'radial-gradient(circle, rgba(0,0,0,1) 58%, rgba(0,0,0,0) 98%)',
            }}
          />
        </div>

        <span className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-6 py-2.5 text-sm font-medium tracking-[-0.01em] text-[#FFF0F4]/90 backdrop-blur-md transition-all duration-300 group-hover:border-[#F43F6E]/60 group-hover:bg-[#C81444]/25 group-hover:text-white group-hover:shadow-[0_0_30px_rgba(225,29,72,0.35)]">
          {ctaLabel}
        </span>
      </a>
    </div>
  );
}
