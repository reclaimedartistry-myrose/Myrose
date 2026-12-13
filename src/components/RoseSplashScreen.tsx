'use client';

interface RoseSplashScreenProps {
  visible: boolean;
  headline?: string;
  sublabel?: string;
}

export function RoseSplashScreen({ visible }: RoseSplashScreenProps) {
  return (
    <div
      aria-hidden={!visible}
      className={`fixed inset-0 z-[100] flex h-[100dvh] w-full max-w-[100vw] items-center justify-center overflow-hidden bg-[#060103] transition-all duration-300 ${
        visible
          ? 'pointer-events-auto opacity-100 scale-100'
          : 'pointer-events-none opacity-0 scale-105'
      }`}
    >
      <div className="relative flex h-48 w-48 items-center justify-center sm:h-56 sm:w-56">
        <span aria-hidden="true" className="rose-signal-core pointer-events-none absolute inset-2" />
        <span
          aria-hidden="true"
          className="rose-signal-wave pointer-events-none absolute inset-6"
          style={{ animationDelay: '0s', animationDuration: '1.8s' }}
        />
        <span
          aria-hidden="true"
          className="rose-signal-wave pointer-events-none absolute inset-6"
          style={{ animationDelay: '0.6s', animationDuration: '1.8s' }}
        />
        <span
          aria-hidden="true"
          className="rose-signal-wave pointer-events-none absolute inset-6"
          style={{ animationDelay: '1.2s', animationDuration: '1.8s' }}
        />
        <img
          src="/images/center-rose.webp?v=3"
          alt="My Rose"
          draggable={false}
          className="animate-rose-heartbeat relative z-10 h-32 w-32 object-contain drop-shadow-[0_18px_36px_rgba(225,29,72,0.55)] sm:h-40 sm:w-40"
        />
      </div>
    </div>
  );
}
