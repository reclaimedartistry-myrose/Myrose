'use client';

import { Sparkles } from '@/components/PremiumIcons';
import { RomanticRose3DScene } from '@/components/RomanticRose3DScene';

interface RoseSplashScreenProps {
  visible: boolean;
  headline: string;
  sublabel: string;
}

export function RoseSplashScreen({ visible, headline, sublabel }: RoseSplashScreenProps) {
  return (
    <div
      aria-hidden={!visible}
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-[#060103] px-6 text-center transition-all duration-500 ${
        visible
          ? 'pointer-events-auto opacity-100 scale-100'
          : 'pointer-events-none opacity-0 scale-105'
      }`}
    >
      {/* Subtle 3D Floating Velvet Petals */}
      {visible && (
        <RomanticRose3DScene variant="splash" className="absolute inset-0 z-0 opacity-65" />
      )}

      {/* Radial Ruby Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute h-80 w-80 rounded-full opacity-45"
        style={{
          background:
            'radial-gradient(circle, rgba(225, 29, 72, 0.5) 0%, rgba(120, 11, 41, 0.16) 48%, rgba(0, 0, 0, 0) 75%)',
        }}
      />

      {/* Center Blooming Studio Rose + Progress Pulse */}
      <div className="relative z-10 flex max-w-xs flex-col items-center">
        <div className="relative flex h-36 w-36 items-center justify-center sm:h-44 sm:w-44">
          <span className="absolute inset-0 animate-ping rounded-full border border-[#F43F6E]/35" />
          <span className="absolute inset-3 rounded-full border border-[#FDA4BA]/25" />
          <img
            src="/images/center-rose.webp?v=3"
            alt="My Rose"
            draggable={false}
            className="animate-rose-float h-32 w-32 object-contain drop-shadow-[0_16px_32px_rgba(225,29,72,0.48)] sm:h-40 sm:w-40"
          />
        </div>

        <p className="mt-5 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#FDA4BA]">
          <Sparkles className="h-3.5 w-3.5 text-[#F43F6E]" />
          MY ROSE
        </p>

        <h2 className="mt-2 text-lg font-semibold tracking-[-0.02em] text-white sm:text-xl">
          {headline}
        </h2>
        <p className="mt-1 text-xs text-[#FFD4E0]/75">{sublabel}</p>

        {/* Animated Crimson Shimmer Loading Bar */}
        <div className="mt-5 h-1 w-44 overflow-hidden rounded-full bg-white/10">
          <div className="h-full w-1/2 animate-[pulse_1s_ease-in-out_infinite] rounded-full bg-gradient-to-r from-[#9E0E35] via-[#F43F6E] to-[#FDA4BA] shadow-[0_0_12px_#F43F6E]" />
        </div>
      </div>
    </div>
  );
}
