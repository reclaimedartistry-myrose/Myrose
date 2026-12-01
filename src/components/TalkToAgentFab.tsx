'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Headset, X } from '@/components/PremiumIcons';
import type { AgentSupportMessage } from '@/lib/types';

export const AGENT_WHATSAPP_DISPLAY = '+234 702 531 4099';
export const AGENT_WHATSAPP_E164 = '2347025314099';

const STORAGE_KEY = 'myrose_agent_fab_pos_v2';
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
  const pathname = usePathname();
  const whatsappUrl = buildAgentWhatsAppUrl(memberNickname);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [viewportWidth, setViewportWidth] = useState<number>(0);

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

  const suppressToggleUntilRef = useRef<number>(0);

  // Minimize back to the Headset icon on route navigation
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const clampCoordinates = useCallback((rawX: number, rawY: number) => {
    if (typeof window === 'undefined') return { x: rawX, y: rawY };
    const el = containerRef.current;
    const width = el?.offsetWidth || 48;
    const height = el?.offsetHeight || 48;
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
    setViewportWidth(window.innerWidth);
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
      setViewportWidth(window.innerWidth);
      setPos((prev) => (prev ? clampCoordinates(prev.x, prev.y) : null));
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, [clampCoordinates]);

  // Collapse when clicking/tapping outside or pressing Escape
  useEffect(() => {
    if (!open) return;

    const handleOutsidePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (containerRef.current && target && !containerRef.current.contains(target)) {
        setOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('pointerdown', handleOutsidePointerDown);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('pointerdown', handleOutsidePointerDown);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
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

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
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

  const finishDrag = (e: React.PointerEvent<HTMLButtonElement>) => {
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
      suppressToggleUntilRef.current = Date.now() + 300;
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

  const handleToggleButton = () => {
    if (dragStateRef.current.movedBeyondThreshold || Date.now() < suppressToggleUntilRef.current) {
      return;
    }
    setOpen((prev) => !prev);
  };

  // Expand toward the interior of the screen so the pill never overflows 100vw
  const expandLeftward = pos
    ? viewportWidth > 0
      ? pos.x + 26 > viewportWidth / 2
      : align === 'right'
    : align === 'right';

  const defaultAnchorClasses =
    align === 'left'
      ? 'left-3.5 sm:left-6'
      : 'right-3.5 sm:right-6';

  return (
    <div
      ref={containerRef}
      className={`fixed z-50 ${pos ? '' : defaultAnchorClasses}`}
      style={
        pos
          ? { left: `${pos.x}px`, top: `${pos.y}px` }
          : { bottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))' }
      }
    >
      {/* Expanded "Talk to an Agent" Action Pill (Revealed When Minimized Headset Button Is Clicked) */}
      {open && (
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          draggable={false}
          onClick={() => setOpen(false)}
          aria-label={`Talk to an Agent on WhatsApp (${AGENT_WHATSAPP_DISPLAY})`}
          className={`absolute top-1/2 -translate-y-1/2 inline-flex max-w-[calc(100vw-5rem)] items-center gap-2 whitespace-nowrap rounded-full border border-[#FFA3BC]/65 bg-gradient-to-r from-[#E11D48] via-[#B8113D] to-[#650924] px-4 py-2.5 text-xs font-semibold text-white shadow-[0_16px_40px_rgba(225,29,72,0.78)] ring-4 ring-[#0D0407]/85 transition-all duration-200 hover:scale-[1.03] hover:shadow-[0_20px_46px_rgba(244,63,110,0.9)] active:scale-95 sm:px-5 sm:py-3 sm:text-sm ${
            expandLeftward ? 'right-full mr-2.5' : 'left-full ml-2.5'
          }`}
        >
          <span className="relative flex h-2 w-2 shrink-0 sm:h-2.5 sm:w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400 sm:h-2.5 sm:w-2.5" />
          </span>
          <Headset className="h-4 w-4 shrink-0 text-[#FFE4EC]" />
          <span>Talk to an Agent</span>
        </a>
      )}

      {/* Minimized Moveable Circular Headset Trigger Button */}
      <button
        type="button"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onClick={handleToggleButton}
        aria-expanded={open}
        aria-label={open ? 'Minimize Talk to an Agent' : 'Open Talk to an Agent'}
        title="Drag to move • Click to open Talk to an Agent"
        className={`group relative flex h-12 w-12 touch-none select-none items-center justify-center rounded-full border border-[#FFA3BC]/60 bg-gradient-to-b from-[#E11D48] via-[#B8113D] to-[#580820] text-white ring-4 ring-[#0D0407]/85 sm:h-14 sm:w-14 ${
          isDragging
            ? 'scale-108 cursor-grabbing shadow-[0_22px_50px_rgba(244,63,110,0.95)] transition-none'
            : 'cursor-grab shadow-[0_14px_34px_rgba(225,29,72,0.68)] transition-all duration-200 hover:scale-[1.06] hover:shadow-[0_18px_42px_rgba(244,63,110,0.88)] active:cursor-grabbing'
        }`}
      >
        {/* Subtle Live Online Indicator Badge */}
        <span className="pointer-events-none absolute right-0.5 top-0.5 flex h-2.5 w-2.5 sm:h-3 sm:w-3">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-75" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-[#19040B] sm:h-3 sm:w-3" />
        </span>

        {open ? (
          <X className="h-5 w-5 text-white sm:h-6 sm:w-6" />
        ) : (
          <Headset className="h-5 w-5 text-[#FFF5F7] transition-transform duration-200 group-hover:scale-110 sm:h-6 sm:w-6" />
        )}
      </button>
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

  // Never display Talk to an Agent on the Home page (/), avoid duplicating /member/*,
  // and avoid covering /admin moderation tables.
  if (
    pathname === '/' ||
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
