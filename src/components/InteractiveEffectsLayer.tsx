'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';

interface ClickBurst {
  id: number;
  x: number;
  y: number;
  sparks: Array<{ dx: number; dy: number; size: number; delay: number }>;
}

export function InteractiveEffectsLayer() {
  const pathname = usePathname();
  const [scrollProgress, setScrollProgress] = useState(0);
  const [bursts, setBursts] = useState<ClickBurst[]>([]);
  const auraRef = useRef<HTMLDivElement | null>(null);
  const nextIdRef = useRef(1);

  // 1. Smooth Scroll Progress Bar + Scroll-Reveal Observer on every route change
  useEffect(() => {
    const updateScroll = () => {
      const doc = document.documentElement;
      const maxScroll = doc.scrollHeight - window.innerHeight;
      const ratio = maxScroll > 24 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0;
      setScrollProgress(ratio);
      doc.style.setProperty('--scroll-y', `${Math.round(window.scrollY)}px`);
    };

    updateScroll();
    window.addEventListener('scroll', updateScroll, { passive: true });
    window.addEventListener('resize', updateScroll, { passive: true });

    // Observe all [data-reveal] elements (including dynamically mounted views/lists)
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
          }
        });
      },
      { threshold: 0.01, rootMargin: '120px 0px 120px 0px' }
    );

    const scanTargets = () => {
      document.querySelectorAll('[data-reveal]:not(.is-revealed)').forEach((el) => {
        observer.observe(el);
      });
    };
    scanTargets();
    const rescanTimer = window.setTimeout(scanTargets, 180);

    // Ensure dynamic state switches (e.g. List/Grid/Card toggles, API fetches) never stay opacity:0
    const mutationObserver = new MutationObserver(() => {
      scanTargets();
    });
    mutationObserver.observe(document.body, { childList: true, subtree: true });

    return () => {
      window.removeEventListener('scroll', updateScroll);
      window.removeEventListener('resize', updateScroll);
      window.clearTimeout(rescanTimer);
      mutationObserver.disconnect();
      observer.disconnect();
    };
  }, [pathname]);

  // 2. Silky Pointer-Tracking Ambient Velvet Spotlight (GPU transform, zero layout thrash)
  useEffect(() => {
    let targetX = -500;
    let targetY = -500;
    let currentX = -500;
    let currentY = -500;
    let rafId = 0;

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      targetX = e.clientX;
      targetY = e.clientY;
    };

    const tick = () => {
      currentX += (targetX - currentX) * 0.16;
      currentY += (targetY - currentY) * 0.16;
      if (auraRef.current) {
        auraRef.current.style.transform = `translate3d(${currentX - 180}px, ${currentY - 180}px, 0)`;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  // 3. Tactile Click / Tap Shockwave Ring + Velvet Rose Spark Burst
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      // Only primary click / touch
      if (e.button !== 0 && e.pointerType === 'mouse') return;

      const id = nextIdRef.current++;
      const count = 6;
      const sparks = Array.from({ length: count }, (_, idx) => {
        const angle = (Math.PI * 2 * idx) / count + (Math.random() - 0.5) * 0.5;
        const dist = 24 + Math.random() * 26;
        return {
          dx: Math.round(Math.cos(angle) * dist),
          dy: Math.round(Math.sin(angle) * dist - 6),
          size: 3 + Math.round(Math.random() * 3),
          delay: idx * 18,
        };
      });

      setBursts((prev) => [...prev.slice(-4), { id, x: e.clientX, y: e.clientY, sparks }]);
      window.setTimeout(() => {
        setBursts((prev) => prev.filter((b) => b.id !== id));
      }, 680);
    };

    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, []);

  return (
    <>
      {/* Top Scroll Progress Silk Line */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-[80] h-[2.5px] overflow-hidden bg-transparent"
      >
        <div
          className="h-full origin-left bg-gradient-to-r from-[#9E0E35] via-[#F43F6E] to-[#FDA4BA] shadow-[0_0_12px_rgba(244,63,110,0.85)] transition-transform duration-150 ease-out"
          style={{
            transform: `scaleX(${scrollProgress})`,
            opacity: scrollProgress > 0.01 ? 1 : 0,
          }}
        />
      </div>

      {/* Subtle Ambient Velvet Pointer Spotlight */}
      <div
        ref={auraRef}
        aria-hidden="true"
        className="pointer-events-none fixed left-0 top-0 z-[5] hidden h-[360px] w-[360px] rounded-full md:block"
        style={{
          background:
            'radial-gradient(circle, rgba(225, 29, 72, 0.09) 0%, rgba(158, 14, 53, 0.03) 45%, rgba(0, 0, 0, 0) 72%)',
          willChange: 'transform',
        }}
      />

      {/* Global Click Shockwave Rings & Micro Sparks */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[95] overflow-hidden">
        {bursts.map((b) => (
          <div key={b.id} style={{ left: b.x, top: b.y }} className="absolute -translate-x-1/2 -translate-y-1/2">
            <span className="block h-9 w-9 animate-click-ring rounded-full border border-[#FB7196]/75" />
            {b.sparks.map((s, idx) => (
              <span
                key={idx}
                className="absolute left-1/2 top-1/2 rounded-full bg-[#FDA4BA] shadow-[0_0_8px_#F43F6E] animate-click-spark"
                style={
                  {
                    width: `${s.size}px`,
                    height: `${s.size}px`,
                    '--spark-dx': `${s.dx}px`,
                    '--spark-dy': `${s.dy}px`,
                    animationDelay: `${s.delay}ms`,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>
        ))}
      </div>
    </>
  );
}
