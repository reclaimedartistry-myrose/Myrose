'use client';

import { usePathname } from 'next/navigation';
import { Headset } from '@/components/PremiumIcons';
import type { AgentSupportMessage } from '@/lib/types';

export const AGENT_WHATSAPP_DISPLAY = '+234 702 531 4099';
export const AGENT_WHATSAPP_E164 = '2347025314099';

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
  const positionClasses =
    align === 'left'
      ? 'fixed bottom-4 left-3.5 z-50 sm:bottom-6 sm:left-6'
      : 'fixed bottom-4 right-3.5 z-50 sm:bottom-6 sm:right-6';

  return (
    <div
      className={positionClasses}
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Talk to an Agent on WhatsApp (${AGENT_WHATSAPP_DISPLAY})`}
        className="group inline-flex max-w-[calc(100vw-1.75rem)] items-center gap-2 rounded-full border border-[#FFA3BC]/55 bg-gradient-to-r from-[#E11D48] via-[#B8113D] to-[#650924] px-3.5 py-2.5 text-[11px] font-semibold text-white shadow-[0_14px_36px_rgba(225,29,72,0.68)] ring-4 ring-[#0D0407]/85 transition-all duration-300 hover:-translate-y-0.5 hover:scale-[1.03] hover:shadow-[0_18px_42px_rgba(244,63,110,0.85)] active:scale-95 sm:gap-2.5 sm:px-5 sm:py-3.5 sm:text-sm"
      >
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
  // Everywhere else — including Home (/), Login, Paywall, Discovery, Profiles, Bookings, and Account —
  // render "Talk to an Agent" as a dedicated floating button (docked bottom-left when the bottom-right Rose menu is active).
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
