'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { GripVertical, Headset } from '@/components/PremiumIcons';
import type { AgentSupportMessage } from '@/lib/types';

export const AGENT_WHATSAPP_DISPLAY = '+234 702 531 4099';
export const AGENT_WHATSAPP_E164 = '2347025314099';

const STORAGE_KEY = 'myrose_agent_fab_pos_v1';
const EDGE_MARGIN = 10;
const DRAG_THRESHOLD_PX = 6;

export function buildAgentWhatsAppUrl(memberNickname?: string | null): string {
  const cleanName = memberNickname?.trim();
  const greeting = cleanName
    ? `Hello MY ROSE Agent, this is ${cleanName}. I would like assistance.`
    : 'Hello MY ROSE Agent, I would like assistance.';
  return `https://wa.me/${AGENT_WHATSAPP_E164}?text=${encodeURIComponent(greeting)}`;
}

interface TalkToAgentFabProps {
  initialMessages?: AgentSupportMessage[];
  memberNickname?: string | null;
  align?: 'left' | 'right';
}

export function TalkToAgentFab({ memberNickname, align = 'right' }: TalkToAgentFabProps) {
  const whatsappUrl = buildAgentWhatsAppUrl(memberNickname);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number;
    startClientX: number;
    startClientY: number;
    originX: number;
    originY: number;
    movedBeyondThreshold: boolean;
  }>({
    active: false,
    pointerId: -1,
    startClientX: 0,
    startClientY: 0,
    originX: 0,
    originY: 0,
    movedBeyondThreshold: false,
  });

  const suppressClickUntilRef = useRef<number>(0);

  const clampCoordinates = useCallback((rawX: number, rawY: number) => {
    if (typeof window === 'undefined') return { x: rawX, y: rawY };
    const el = containerRef.current;
    const width = el?.offsetWidth || 168;
    const height = el?.offsetHeight || 44;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    const maxX = Math.max(EDGE_MARGIN, vw - width - EDGE_MARGIN);
    const maxY = Math.max(EDGE_MARGIN, vh - height - EDGE_MARGIN);

    return {
      x: Math.min(maxX, Math.max(EDGE_MARGIN, Math.round(rawX))),
      y: Math.min(maxY, Math.max(EDGE_MARGIN, Math.round(rawY))),
    };
  }, []);

  // Restore saved user position across route navigations and keep clamped on screen resize
  useEffect(() => {
    try {
      const savedRaw = window.sessionStorage.getItem(STORAGE_KEY);
      if (savedRaw) {
        const parsed = JSON.parse(savedRaw) as { rx?: number; ry?: number };
        if (typeof parsed.rx === 'number' && typeof parsed.ry === 'number') {
          const next = clampCoordinates(
            parsed.rx * window.innerWidth,
            parsed.ry * window.innerHeight
          );
          setPos(next);
        }
      }
    } catch {
      // Ignore storage access restrictions
    }

    const handleResize = () => {
      setPos((prev) => (prev ? clampCoordinates(prev.x, prev.y) : null));
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, [clampCoordinates]);

  const handlePointerDown = (e: React.PointerEvent<HTMLAnchorElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const el = containerRef.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    const startX = pos ? pos.x : rect.left;
    const startY = pos ? pos.y : rect.top;

    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX: startX,
      originY: startY,
      movedBeyondThreshold: false,
    };

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Safe fallback if pointer capture isn't supported
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLAnchorElement>) => {
    const state = dragStateRef.current;
    if (!state.active || state.pointerId !== e.pointerId) return;

    const dx = e.clientX - state.startClientX;
    const dy = e.clientY - state.startClientY;

    if (!state.movedBeyondThreshold && Math.hypot(dx, dy) > DRAG_THRESHOLD_PX) {
      state.movedBeyondThreshold = true;
      setIsDragging(true);
    }

    if (state.movedBeyondThreshold) {
      const clamped = clampCoordinates(state.originX + dx, state.originY + dy);
      setPos(clamped);
    }
  };

  const finishDrag = (e: React.PointerEvent<HTMLAnchorElement>) => {
    const state = dragStateRef.current;
    if (!state.active || state.pointerId !== e.pointerId) return;

    const wasDragged = state.movedBeyondThreshold;
    state.active = false;
    state.pointerId = -1;
    setIsDragging(false);

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }

    if (wasDragged) {
      suppressClickUntilRef.current = Date.now() + 350;
      const el = containerRef.current;
      if (el && typeof window !== 'undefined' && window.innerWidth > 0 && window.innerHeight > 0) {
        const rect = el.getBoundingClientRect();
        const clamped = clampCoordinates(rect.left, rect.top);
        setPos(clamped);
        try {
          window.sessionStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({
              rx: clamped.x / window.innerWidth,
              ry: clamped.y / window.innerHeight,
            })
          );
        } catch {
          // Ignore storage restrictions
        }
      }
    }
  };

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (dragStateRef.current.movedBeyondThreshold || Date.now() < suppressClickUntilRef.current) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const defaultAnchorClasses =
    align === 'left'
      ? 'bottom-4 left-3.5 sm:bottom-6 sm:left-6'
      : 'bottom-4 right-3.5 sm:bottom-6 sm:right-6';

  return (
    <div
      ref={containerRef}
      className={`fixed z-50 ${pos ? '' : defaultAnchorClasses}`}
      style={
        pos
          ? { left: `${pos.x}px`, top: `${pos.y}px` }
          : { paddingBottom: 'env(safe-area-inset-bottom, 0px)' }
      }
    >
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        draggable={false}
        onDragStart={(e) => e.preventDefault()}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onClick={handleClick}
        title="Drag to move anywhere • Tap to message an Agent on WhatsApp"
        aria-label={`Talk to an Agent on WhatsApp (${AGENT_WHATSAPP_DISPLAY}) — draggable floating button`}
        className={`group inline-flex max-w-[calc(100vw-1.5rem)] touch-none select-none items-center gap-1.5 rounded-full border border-[#FFA3BC]/60 bg-gradient-to-r from-[#E11D48] via-[#B8113D] to-[#650924] pl-2.5 pr-3.5 py-2.5 text-[11px] font-semibold text-white ring-4 ring-[#0D0407]/85 sm:gap-2 sm:pl-3.5 sm:pr-5 sm:py-3.5 sm:text-sm ${
          isDragging
            ? 'scale-105 cursor-grabbing shadow-[0_22px_50px_rgba(244,63,110,0.92)] transition-none'
            : 'cursor-grab shadow-[0_14px_36px_rgba(225,29,72,0.68)] transition-all duration-200 hover:scale-[1.03] hover:shadow-[0_18px_42px_rgba(244,63,110,0.85)] active:cursor-grabbing'
        }`}
      >
        <GripVertical
          aria-hidden="true"
          className="h-3.5 w-3.5 shrink-0 text-[#FFD4E0]/75 transition-opacity group-hover:text-white sm:h-4 sm:w-4"
        />
        <span className="relative flex h-2 w-2 shrink-0 sm:h-2.5 sm:w-2.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-75" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400 sm:h-2.5 sm:w-2.5" />
        </span>
        <Headset className="h-3.5 w-3.5 shrink-0 text-[#FFE4EC] sm:h-4 sm:w-4" />
        <span className="whitespace-nowrap">Talk to an Agent</span>
      </a>
    </div>
  );
}

export function GlobalTalkToAgentFab({
  hasFloatingRoseMenu,
  userName,
}: {
  hasFloatingRoseMenu: boolean;
  userName?: string | null;
}) {
  const pathname = usePathname();

  // Avoid duplicating /member/* (which renders its own nickname-aware FAB) or covering /admin tables.
  if (
    pathname.startsWith('/admin') ||
    pathname.startsWith('/member/dashboard') ||
    pathname.startsWith('/member/application') ||
    pathname.startsWith('/member/status')
  ) {
    return null;
  }

  return (
    <TalkToAgentFab
      memberNickname={userName}
      align={hasFloatingRoseMenu ? 'left' : 'right'}
    />
  );
}
