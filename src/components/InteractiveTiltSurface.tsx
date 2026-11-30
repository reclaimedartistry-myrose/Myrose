'use client';

import { useState } from 'react';

interface InteractiveTiltSurfaceProps {
  children: React.ReactNode;
  className?: string;
  maxTilt?: number;
}

export function InteractiveTiltSurface({
  children,
  className = '',
  maxTilt = 6,
}: InteractiveTiltSurfaceProps) {
  const [state, setState] = useState({ rx: 0, ry: 0, gx: 50, gy: 25, active: false });

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setState({
      rx: Number(((0.5 - py) * maxTilt * 2).toFixed(2)),
      ry: Number(((px - 0.5) * maxTilt * 2).toFixed(2)),
      gx: Math.round(px * 100),
      gy: Math.round(py * 100),
      active: true,
    });
  };

  const handleLeave = () => {
    setState({ rx: 0, ry: 0, gx: 50, gy: 25, active: false });
  };

  return (
    <div
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      className={`relative transition-transform duration-300 ease-out ${className}`}
      style={{
        transform: `perspective(1100px) rotateX(${state.rx}deg) rotateY(${state.ry}deg)`,
      }}
    >
      {/* Dynamic pointer-tracking specular sheen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-300"
        style={{
          opacity: state.active ? 1 : 0,
          background: `radial-gradient(380px circle at ${state.gx}% ${state.gy}%, rgba(255, 185, 205, 0.16), transparent 65%)`,
        }}
      />
      {children}
    </div>
  );
}
