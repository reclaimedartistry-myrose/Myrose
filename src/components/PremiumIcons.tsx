import type { SVGProps } from 'react';

export interface PremiumIconProps extends SVGProps<SVGSVGElement> {
  size?: number | string;
}

function BaseSvg({
  size = 24,
  className = '',
  children,
  ...rest
}: PremiumIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`mr-lux-icon ${className}`.trim()}
      {...rest}
    >
      {children}
    </svg>
  );
}

/* ============================================================================
   BRAND, LUXURY & DISCOVERY EMBLEMS
   ============================================================================ */

export function Sparkles(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path
        d="M12 2.5C12.7 6.6 14.4 8.3 18.5 9C14.4 9.7 12.7 11.4 12 15.5C11.3 11.4 9.6 9.7 5.5 9C9.6 8.3 11.3 6.6 12 2.5Z"
        fill="currentColor"
        fillOpacity={0.24}
      />
      <path
        d="M18.5 14.5C18.9 16.5 19.7 17.3 21.7 17.7C19.7 18.1 18.9 18.9 18.5 20.9C18.1 18.9 17.3 18.1 15.3 17.7C17.3 17.3 18.1 16.5 18.5 14.5Z"
        fill="currentColor"
        fillOpacity={0.28}
      />
      <path d="M5.5 15.5V19.5M3.5 17.5H7.5" strokeWidth={1.6} />
    </BaseSvg>
  );
}

export function Crown(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path
        d="M3.5 17.5L2.5 7.5L7.8 11.5L12 5L16.2 11.5L21.5 7.5L20.5 17.5H3.5Z"
        fill="currentColor"
        fillOpacity={0.22}
      />
      <path d="M4 20.2H20" strokeWidth={1.9} />
      <circle cx="12" cy="4.2" r="1" fill="currentColor" stroke="none" />
      <circle cx="2.5" cy="6.8" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="21.5" cy="6.8" r="0.9" fill="currentColor" stroke="none" />
    </BaseSvg>
  );
}

export function Heart(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path
        d="M12 20.4C12 20.4 3.5 15.1 3.5 8.9C3.5 6 5.8 3.8 8.6 3.8C10.3 3.8 11.5 4.6 12 5.7C12.5 4.6 13.7 3.8 15.4 3.8C18.2 3.8 20.5 6 20.5 8.9C20.5 15.1 12 20.4 12 20.4Z"
        fill="currentColor"
        fillOpacity={0.22}
      />
      <path d="M12 20.4C12 20.4 3.5 15.1 3.5 8.9C3.5 6 5.8 3.8 8.6 3.8C10.3 3.8 11.5 4.6 12 5.7C12.5 4.6 13.7 3.8 15.4 3.8C18.2 3.8 20.5 6 20.5 8.9C20.5 15.1 12 20.4 12 20.4Z" />
      <path d="M7.2 7.4C6.5 8 6.3 8.9 6.5 9.8" strokeOpacity={0.65} strokeWidth={1.4} />
    </BaseSvg>
  );
}

export function Star(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path
        d="M12 3L14.7 8.5L20.8 9.4L16.4 13.7L17.4 19.8L12 16.9L6.6 19.8L7.6 13.7L3.2 9.4L9.3 8.5L12 3Z"
        fill="currentColor"
        fillOpacity={0.22}
      />
      <path d="M12 3L14.7 8.5L20.8 9.4L16.4 13.7L17.4 19.8L12 16.9L6.6 19.8L7.6 13.7L3.2 9.4L9.3 8.5L12 3Z" />
    </BaseSvg>
  );
}

export function BadgeCheck(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path
        d="M12 2.6L14.6 4.4L17.8 4.2L18.9 7.2L21.4 9.2L20.4 12.2L21.4 15.2L18.9 17.2L17.8 20.2L14.6 20L12 21.8L9.4 20L6.2 20.2L5.1 17.2L2.6 15.2L3.6 12.2L2.6 9.2L5.1 7.2L6.2 4.2L9.4 4.4L12 2.6Z"
        fill="currentColor"
        fillOpacity={0.22}
      />
      <path d="M9.1 12.3L11.1 14.3L15.2 10.1" strokeWidth={2} />
    </BaseSvg>
  );
}

export function Radio(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity={0.14} strokeOpacity={0.45} />
      <circle cx="12" cy="12" r="5.5" strokeOpacity={0.75} />
      <circle cx="12" cy="12" r="2.2" fill="currentColor" />
    </BaseSvg>
  );
}

/* ============================================================================
   SECURITY, PRIVACY & VERIFICATION CRESTS
   ============================================================================ */

export function ShieldCheck(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path
        d="M12 2.8L19.5 5.8V11.6C19.5 16.4 16.3 19.8 12 21.4C7.7 19.8 4.5 16.4 4.5 11.6V5.8L12 2.8Z"
        fill="currentColor"
        fillOpacity={0.2}
      />
      <path d="M9 12.2L11.1 14.3L15.3 9.9" strokeWidth={1.95} />
    </BaseSvg>
  );
}

export function ShieldAlert(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path
        d="M12 2.8L19.5 5.8V11.6C19.5 16.4 16.3 19.8 12 21.4C7.7 19.8 4.5 16.4 4.5 11.6V5.8L12 2.8Z"
        fill="currentColor"
        fillOpacity={0.22}
      />
      <path d="M12 8.2V12.8" strokeWidth={2} />
      <circle cx="12" cy="16.1" r="1" fill="currentColor" stroke="none" />
    </BaseSvg>
  );
}

export function Lock(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <rect
        x="4.5"
        y="10.5"
        width="15"
        height="10.5"
        rx="3.2"
        fill="currentColor"
        fillOpacity={0.22}
      />
      <path d="M8 10.5V7.3C8 5.1 9.8 3.3 12 3.3C14.2 3.3 16 5.1 16 7.3V10.5" />
      <circle cx="12" cy="15.2" r="1.25" fill="currentColor" stroke="none" />
      <path d="M12 16.2V17.8" strokeWidth={1.8} />
    </BaseSvg>
  );
}

export function KeyRound(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <circle cx="8.5" cy="15.5" r="4.8" fill="currentColor" fillOpacity={0.22} />
      <circle cx="8.2" cy="15.8" r="1.3" fill="currentColor" stroke="none" />
      <path d="M12 12L20.5 3.5M17.5 6.5L20 9M15 9L17.2 11.2" />
    </BaseSvg>
  );
}

export function Eye(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path
        d="M2.4 12C4.1 7.6 7.7 5.2 12 5.2C16.3 5.2 19.9 7.6 21.6 12C19.9 16.4 16.3 18.8 12 18.8C7.7 18.8 4.1 16.4 2.4 12Z"
        fill="currentColor"
        fillOpacity={0.16}
      />
      <circle cx="12" cy="12" r="3.1" fill="currentColor" fillOpacity={0.28} />
      <circle cx="12" cy="12" r="1.1" fill="currentColor" stroke="none" />
    </BaseSvg>
  );
}

export function EyeOff(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path
        d="M4.2 7.8C3.4 8.9 2.8 10.3 2.3 12C4 16.3 7.6 18.8 12 18.8C14.1 18.8 16 18.2 17.6 17.1"
        fill="currentColor"
        fillOpacity={0.14}
      />
      <path d="M9.5 5.5C10.3 5.3 11.1 5.2 12 5.2C16.4 5.2 20 7.7 21.7 12C21.1 13.4 20.3 14.6 19.3 15.6" />
      <path d="M9.9 9.9C9.3 10.5 9 11.2 9 12C9 13.7 10.3 15 12 15C12.8 15 13.5 14.7 14.1 14.1" />
      <path d="M3.5 3.5L20.5 20.5" strokeWidth={1.9} />
    </BaseSvg>
  );
}

export function Ban(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity={0.16} />
      <path d="M5.7 5.7L18.3 18.3" strokeWidth={1.9} />
    </BaseSvg>
  );
}

export function Flag(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path
        d="M5 4.2H18.8L16.4 8.8L18.8 13.4H5V4.2Z"
        fill="currentColor"
        fillOpacity={0.22}
      />
      <path d="M5 3.5V20.5" strokeWidth={1.9} />
    </BaseSvg>
  );
}

/* ============================================================================
   NAVIGATION, SLIDERS & DIRECTIONAL CONTROLS
   ============================================================================ */

export function ChevronLeft(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path d="M14.8 5.5L8.3 12L14.8 18.5" strokeWidth={2.05} />
    </BaseSvg>
  );
}

export function ChevronRight(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path d="M9.2 5.5L15.7 12L9.2 18.5" strokeWidth={2.05} />
    </BaseSvg>
  );
}

export function ChevronDown(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path d="M6 9.3L12 15.3L18 9.3" strokeWidth={1.95} />
    </BaseSvg>
  );
}

export function ArrowLeft(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path d="M19 12H5.2" strokeWidth={1.85} />
      <path d="M11 6L5 12L11 18" strokeWidth={1.95} />
    </BaseSvg>
  );
}

export function ArrowRight(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path d="M5 12H18.8" strokeWidth={1.85} />
      <path d="M13 6L19 12L13 18" strokeWidth={1.95} />
    </BaseSvg>
  );
}

export function ArrowUpRight(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path d="M7 17L17 7" strokeWidth={1.95} />
      <path d="M8.5 7H17V15.5" strokeWidth={1.95} />
    </BaseSvg>
  );
}

export function Menu(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path d="M4 7H20" strokeWidth={1.9} />
      <path d="M4 12H16.5" strokeWidth={1.9} />
      <path d="M4 17H20" strokeWidth={1.9} />
    </BaseSvg>
  );
}

export function MoreHorizontal(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <circle cx="6" cy="12" r="1.5" fill="currentColor" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" />
      <circle cx="18" cy="12" r="1.5" fill="currentColor" />
    </BaseSvg>
  );
}

export function List(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <circle cx="5" cy="7" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="5" cy="12" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="5" cy="17" r="1.2" fill="currentColor" stroke="none" />
      <path d="M9 7H19.5M9 12H19.5M9 17H19.5" strokeWidth={1.85} />
    </BaseSvg>
  );
}

export function LayoutDashboard(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <rect x="3.5" y="3.5" width="7.5" height="8.5" rx="2.2" fill="currentColor" fillOpacity={0.24} />
      <rect x="13" y="3.5" width="7.5" height="5.2" rx="2" fill="currentColor" fillOpacity={0.14} />
      <rect x="13" y="11" width="7.5" height="9.5" rx="2.2" fill="currentColor" fillOpacity={0.24} />
      <rect x="3.5" y="14.3" width="7.5" height="6.2" rx="2" fill="currentColor" fillOpacity={0.14} />
    </BaseSvg>
  );
}

export function Search(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <circle cx="11" cy="11" r="6.8" fill="currentColor" fillOpacity={0.18} />
      <path d="M16 16L20.5 20.5" strokeWidth={2} />
    </BaseSvg>
  );
}

export function Expand(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path d="M15 4H20V9M9 20H4V15M20 4L14.2 9.8M4 20L9.8 14.2" strokeWidth={1.85} />
    </BaseSvg>
  );
}

export function Link2(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path
        d="M9.5 16H7.8C5.4 16 3.5 14.1 3.5 11.7C3.5 9.3 5.4 7.4 7.8 7.4H9.5"
        strokeWidth={1.85}
      />
      <path
        d="M14.5 7.4H16.2C18.6 7.4 20.5 9.3 20.5 11.7C20.5 14.1 18.6 16 16.2 16H14.5"
        strokeWidth={1.85}
      />
      <path d="M8.5 11.7H15.5" strokeWidth={1.95} />
    </BaseSvg>
  );
}

/* ============================================================================
   PAYMENTS, REVENUE & BOOKING ICONS
   ============================================================================ */

export function CreditCard(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <rect
        x="2.8"
        y="5"
        width="18.4"
        height="14"
        rx="3"
        fill="currentColor"
        fillOpacity={0.2}
      />
      <path d="M2.8 9.6H21.2" strokeWidth={2} />
      <path d="M6.5 15H10.5" strokeWidth={1.9} />
      <circle cx="17.2" cy="15" r="1.15" fill="currentColor" stroke="none" />
    </BaseSvg>
  );
}

export function Coins(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <ellipse cx="9.8" cy="7.5" rx="5.8" ry="2.8" fill="currentColor" fillOpacity={0.26} />
      <path d="M4 7.5V12.5C4 14 6.6 15.3 9.8 15.3C13 15.3 15.6 14 15.6 12.5V7.5" />
      <path d="M15.6 10.6C18.1 11.1 20 12.2 20 13.6V17.2C20 18.7 17.5 20 14.4 20C11.7 20 9.5 19 9 17.7" />
    </BaseSvg>
  );
}

export function Percent(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path d="M18.5 5.5L5.5 18.5" strokeWidth={2} />
      <circle cx="7.2" cy="7.2" r="2.5" fill="currentColor" fillOpacity={0.25} />
      <circle cx="16.8" cy="16.8" r="2.5" fill="currentColor" fillOpacity={0.25} />
    </BaseSvg>
  );
}

export function Building2(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path
        d="M5 20.5V5.2C5 4.3 5.7 3.6 6.6 3.6H13.4C14.3 3.6 15 4.3 15 5.2V20.5"
        fill="currentColor"
        fillOpacity={0.2}
      />
      <path d="M15 10.5H18.4C19.3 10.5 20 11.2 20 12.1V20.5" fill="currentColor" fillOpacity={0.12} />
      <path d="M3 20.5H21M8.5 7.5H11.5M8.5 11H11.5M8.5 14.5H11.5" />
    </BaseSvg>
  );
}

export function CalendarHeart(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <rect
        x="3.5"
        y="4.8"
        width="17"
        height="15.7"
        rx="3"
        fill="currentColor"
        fillOpacity={0.18}
      />
      <path d="M8 3V6.3M16 3V6.3M3.5 9.2H20.5" />
      <path
        d="M12 17.6C12 17.6 8.6 15.4 8.6 13.1C8.6 12 9.5 11.2 10.5 11.2C11.2 11.2 11.7 11.6 12 12.1C12.3 11.6 12.8 11.2 13.5 11.2C14.5 11.2 15.4 12 15.4 13.1C15.4 15.4 12 17.6 12 17.6Z"
        fill="currentColor"
        fillOpacity={0.35}
      />
    </BaseSvg>
  );
}

export function CalendarCheck2(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <rect x="3.5" y="4.8" width="17" height="15.7" rx="3" fill="currentColor" fillOpacity={0.18} />
      <path d="M8 3V6.3M16 3V6.3M3.5 9.2H20.5" />
      <path d="M9.2 14.6L11.2 16.6L15.2 12.5" strokeWidth={1.95} />
    </BaseSvg>
  );
}

export function CalendarClock(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path
        d="M20 10.5V6.8C20 5.7 19.1 4.8 18 4.8H6C4.9 4.8 4 5.7 4 6.8V18C4 19.1 4.9 20 6 20H11"
        fill="currentColor"
        fillOpacity={0.16}
      />
      <path d="M8 3V6.2M16 3V6.2M4 9.2H20" />
      <circle cx="17.2" cy="16.8" r="4" fill="currentColor" fillOpacity={0.24} />
      <path d="M17.2 14.9V16.9L18.5 17.7" strokeWidth={1.6} />
    </BaseSvg>
  );
}

export function Clock(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <circle cx="12" cy="12" r="8.8" fill="currentColor" fillOpacity={0.18} />
      <path d="M12 7.2V12.2L15.3 14.1" strokeWidth={1.9} />
    </BaseSvg>
  );
}

export function History(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path d="M3.5 12C3.5 7.3 7.3 3.5 12 3.5C16.7 3.5 20.5 7.3 20.5 12C20.5 16.7 16.7 20.5 12 20.5C8.9 20.5 6.2 18.8 4.7 16.3" />
      <path d="M3.5 7.5V12H8" />
      <path d="M12 7.5V12.2L15 14" />
    </BaseSvg>
  );
}

/* ============================================================================
   STATUS, ACTIONS & FEEDBACK ICONS
   ============================================================================ */

export function Check(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path d="M4.8 12.5L9.6 17.3L19.4 7.2" strokeWidth={2.2} />
    </BaseSvg>
  );
}

export function CheckCircle2(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity={0.22} />
      <path d="M8.5 12.3L10.9 14.7L15.8 9.6" strokeWidth={2} />
    </BaseSvg>
  );
}

export function X(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path d="M6.5 6.5L17.5 17.5M17.5 6.5L6.5 17.5" strokeWidth={2} />
    </BaseSvg>
  );
}

export function XCircle(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity={0.2} />
      <path d="M9.3 9.3L14.7 14.7M14.7 9.3L9.3 14.7" strokeWidth={1.9} />
    </BaseSvg>
  );
}

export function AlertCircle(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity={0.2} />
      <path d="M12 8V12.6" strokeWidth={2} />
      <circle cx="12" cy="16" r="1" fill="currentColor" stroke="none" />
    </BaseSvg>
  );
}

export function AlertTriangle(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path
        d="M10.4 4.3C11.1 3.1 12.9 3.1 13.6 4.3L20.8 17.2C21.5 18.4 20.6 20 19.2 20H4.8C3.4 20 2.5 18.4 3.2 17.2L10.4 4.3Z"
        fill="currentColor"
        fillOpacity={0.2}
      />
      <path d="M12 9.2V13.4" strokeWidth={2} />
      <circle cx="12" cy="16.6" r="1" fill="currentColor" stroke="none" />
    </BaseSvg>
  );
}

export function Info(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity={0.18} />
      <path d="M12 11.2V16.2" strokeWidth={1.95} />
      <circle cx="12" cy="8.1" r="1" fill="currentColor" stroke="none" />
    </BaseSvg>
  );
}

export function Loader2(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <circle cx="12" cy="12" r="8.8" strokeOpacity={0.22} />
      <path d="M20.8 12C20.8 7.1 16.9 3.2 12 3.2" strokeWidth={2.2} />
    </BaseSvg>
  );
}

export function RefreshCw(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path d="M20 11A8.1 8.1 0 0 0 5.5 6.7L4 8.5M4 4.5V8.5H8" />
      <path d="M4 13A8.1 8.1 0 0 0 18.5 17.3L20 15.5M20 19.5V15.5H16" />
    </BaseSvg>
  );
}

export function RotateCcw(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path d="M3.8 8.5H8.5V3.8" />
      <path d="M4.6 8.5A8.5 8.5 0 1 1 5.6 16.8" />
    </BaseSvg>
  );
}

export function RotateCw(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path d="M20.2 8.5H15.5V3.8" />
      <path d="M19.4 8.5A8.5 8.5 0 1 0 18.4 16.8" />
    </BaseSvg>
  );
}

/* ============================================================================
   MEDIA, UPLOADS, PROFILE & COMMUNICATION ICONS
   ============================================================================ */

export function Camera(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path
        d="M3.5 8.8C3.5 7.5 4.5 6.5 5.8 6.5H7.6L9.1 4.5H14.9L16.4 6.5H18.2C19.5 6.5 20.5 7.5 20.5 8.8V17.7C20.5 19 19.5 20 18.2 20H5.8C4.5 20 3.5 19 3.5 17.7V8.8Z"
        fill="currentColor"
        fillOpacity={0.18}
      />
      <circle cx="12" cy="13.1" r="3.4" fill="currentColor" fillOpacity={0.28} />
    </BaseSvg>
  );
}

export function Film(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <rect x="3.2" y="4.5" width="17.6" height="15" rx="2.8" fill="currentColor" fillOpacity={0.18} />
      <path d="M7.5 4.5V19.5M16.5 4.5V19.5M3.2 9.5H7.5M16.5 9.5H20.8M3.2 14.5H7.5M16.5 14.5H20.8" />
      <path d="M10.7 9.8L14.6 12L10.7 14.2V9.8Z" fill="currentColor" stroke="none" />
    </BaseSvg>
  );
}

export function PlayCircle(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity={0.2} />
      <path d="M10.4 8.8L15.8 12L10.4 15.2V8.8Z" fill="currentColor" fillOpacity={0.5} />
    </BaseSvg>
  );
}

export function PauseCircle(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity={0.2} />
      <path d="M10 9V15M14 9V15" strokeWidth={2.1} />
    </BaseSvg>
  );
}

export function Upload(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path d="M12 15.5V4.2M7.5 8.5L12 4L16.5 8.5" strokeWidth={1.95} />
      <path
        d="M4 15.5V18.2C4 19.5 5 20.5 6.3 20.5H17.7C19 20.5 20 19.5 20 18.2V15.5"
        strokeWidth={1.85}
      />
    </BaseSvg>
  );
}

export function Download(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path d="M12 4V15.2M7.5 11L12 15.5L16.5 11" strokeWidth={1.95} />
      <path d="M4 16V18.2C4 19.5 5 20.5 6.3 20.5H17.7C19 20.5 20 19.5 20 18.2V16" />
    </BaseSvg>
  );
}

export function Headset(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path d="M4.5 13V11.5C4.5 7.4 7.9 4 12 4C16.1 4 19.5 7.4 19.5 11.5V13" />
      <rect x="3.2" y="12" width="3.8" height="6" rx="1.8" fill="currentColor" fillOpacity={0.28} />
      <rect x="17" y="12" width="3.8" height="6" rx="1.8" fill="currentColor" fillOpacity={0.28} />
      <path d="M19 17.8C18.4 19.5 16.9 20.6 15 20.6H12.5" />
    </BaseSvg>
  );
}

export function Send(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path
        d="M20.6 3.6L10.2 14M20.6 3.6L14.2 20.6L10.2 14L3.4 9.9L20.6 3.6Z"
        fill="currentColor"
        fillOpacity={0.22}
      />
    </BaseSvg>
  );
}

export function Mail(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <rect x="3" y="5.2" width="18" height="13.6" rx="2.8" fill="currentColor" fillOpacity={0.18} />
      <path d="M3.6 6.5L12 12.4L20.4 6.5" strokeWidth={1.8} />
    </BaseSvg>
  );
}

export function MailCheck(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path
        d="M21 11.5V7.8C21 6.4 19.9 5.2 18.4 5.2H5.6C4.1 5.2 3 6.4 3 7.8V16.2C3 17.6 4.1 18.8 5.6 18.8H12.5"
        fill="currentColor"
        fillOpacity={0.16}
      />
      <path d="M3.6 6.6L12 12.2L20.4 6.6" />
      <path d="M15.2 16.8L17.3 18.9L21.2 14.8" strokeWidth={1.95} />
    </BaseSvg>
  );
}

export function MailPlus(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path
        d="M21 11.5V7.8C21 6.4 19.9 5.2 18.4 5.2H5.6C4.1 5.2 3 6.4 3 7.8V16.2C3 17.6 4.1 18.8 5.6 18.8H12.5"
        fill="currentColor"
        fillOpacity={0.16}
      />
      <path d="M3.6 6.6L12 12.2L20.4 6.6" />
      <path d="M18 14.2V20.2M15 17.2H21" strokeWidth={1.95} />
    </BaseSvg>
  );
}

export function Phone(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path
        d="M6.4 3.8H9.2L10.6 7.6L8.4 9.4C9.5 11.7 11.3 13.5 13.6 14.6L15.4 12.4L19.2 13.8V16.6C19.2 18.2 17.8 19.5 16.2 19.3C9.6 18.7 4.3 13.4 3.7 6.8C3.5 5.2 4.8 3.8 6.4 3.8Z"
        fill="currentColor"
        fillOpacity={0.2}
      />
    </BaseSvg>
  );
}

export function Smartphone(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <rect x="6.2" y="2.8" width="11.6" height="18.4" rx="2.8" fill="currentColor" fillOpacity={0.18} />
      <path d="M10.5 18H13.5" strokeWidth={1.9} />
    </BaseSvg>
  );
}

export function MapPin(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path
        d="M12 21.2C12 21.2 18.8 15.1 18.8 9.8C18.8 6 15.8 3 12 3C8.2 3 5.2 6 5.2 9.8C5.2 15.1 12 21.2 12 21.2Z"
        fill="currentColor"
        fillOpacity={0.22}
      />
      <circle cx="12" cy="9.8" r="2.5" fill="currentColor" fillOpacity={0.4} />
    </BaseSvg>
  );
}

export function Globe(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity={0.16} />
      <ellipse cx="12" cy="12" rx="4" ry="9" />
      <path d="M3.4 9.5H20.6M3.4 14.5H20.6" />
    </BaseSvg>
  );
}

export function Bell(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path
        d="M6 16.5H18L16.6 14.2V10C16.6 7.3 14.6 5.1 12 5.1C9.4 5.1 7.4 7.3 7.4 10V14.2L6 16.5Z"
        fill="currentColor"
        fillOpacity={0.22}
      />
      <path d="M10.2 19.2C10.7 19.9 11.3 20.3 12 20.3C12.7 20.3 13.3 19.9 13.8 19.2" />
      <path d="M12 3.2V5" />
    </BaseSvg>
  );
}

/* ============================================================================
   USERS, ACCOUNT, DOCUMENTS & ADMIN CONTROLS
   ============================================================================ */

export function User(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <circle cx="12" cy="8" r="3.8" fill="currentColor" fillOpacity={0.24} />
      <path
        d="M4.8 19.8C5.6 16.2 8.5 14.2 12 14.2C15.5 14.2 18.4 16.2 19.2 19.8"
        fill="currentColor"
        fillOpacity={0.16}
      />
    </BaseSvg>
  );
}

export function UserCheck(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <circle cx="9.8" cy="8" r="3.6" fill="currentColor" fillOpacity={0.24} />
      <path
        d="M3.5 19.6C4.2 16.3 6.8 14.4 9.8 14.4C12.8 14.4 15.4 16.3 16.1 19.6"
        fill="currentColor"
        fillOpacity={0.16}
      />
      <path d="M16.2 11.4L18 13.2L21.2 9.8" strokeWidth={1.95} />
    </BaseSvg>
  );
}

export function Users(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <circle cx="9.2" cy="8.2" r="3.4" fill="currentColor" fillOpacity={0.24} />
      <path d="M3.2 19.5C3.9 16.4 6.3 14.6 9.2 14.6C12.1 14.6 14.5 16.4 15.2 19.5" fill="currentColor" fillOpacity={0.16} />
      <path d="M15.4 5.4C17 5.8 18.1 7.2 18.1 8.8C18.1 10.4 17 11.8 15.4 12.2" />
      <path d="M17.2 14.8C19.1 15.4 20.4 17 20.8 19.4" />
    </BaseSvg>
  );
}

export function LogOut(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path d="M10 4H6.4C5.1 4 4 5.1 4 6.4V17.6C4 18.9 5.1 20 6.4 20H10" />
      <path d="M15.5 7.5L20 12L15.5 16.5" strokeWidth={1.95} />
      <path d="M9.5 12H19.8" strokeWidth={1.9} />
    </BaseSvg>
  );
}

export function Settings(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <circle cx="12" cy="12" r="3.2" fill="currentColor" fillOpacity={0.28} />
      <path d="M12 3V5.2M12 18.8V21M3 12H5.2M18.8 12H21M5.6 5.6L7.2 7.2M16.8 16.8L18.4 18.4M18.4 5.6L16.8 7.2M7.2 16.8L5.6 18.4" />
    </BaseSvg>
  );
}

export function Edit3(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path
        d="M15.8 4.2L19.8 8.2L8.5 19.5H4.5V15.5L15.8 4.2Z"
        fill="currentColor"
        fillOpacity={0.2}
      />
      <path d="M13.5 6.5L17.5 10.5M13 19.5H20" />
    </BaseSvg>
  );
}

export function Save(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path
        d="M5.5 3.8H16.2L20.2 7.8V18.5C20.2 19.5 19.4 20.2 18.5 20.2H5.5C4.5 20.2 3.8 19.4 3.8 18.5V5.5C3.8 4.5 4.5 3.8 5.5 3.8Z"
        fill="currentColor"
        fillOpacity={0.18}
      />
      <path d="M8 3.8V8.5H15V3.8M7.5 20.2V13.8H16.5V20.2" />
    </BaseSvg>
  );
}

export function Trash2(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path d="M4.5 6.5H19.5M9.5 6.5V4.6C9.5 4 10 3.5 10.6 3.5H13.4C14 3.5 14.5 4 14.5 4.6V6.5" />
      <path
        d="M6.4 6.5L7.2 18.7C7.3 19.7 8.1 20.5 9.1 20.5H14.9C15.9 20.5 16.7 19.7 16.8 18.7L17.6 6.5"
        fill="currentColor"
        fillOpacity={0.18}
      />
      <path d="M10.3 10.5V16.5M13.7 10.5V16.5" />
    </BaseSvg>
  );
}

export function BarChart3(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <rect x="4" y="12.5" width="3.8" height="7.5" rx="1.2" fill="currentColor" fillOpacity={0.22} />
      <rect x="10.1" y="8" width="3.8" height="12" rx="1.2" fill="currentColor" fillOpacity={0.28} />
      <rect x="16.2" y="4" width="3.8" height="16" rx="1.2" fill="currentColor" fillOpacity={0.34} />
    </BaseSvg>
  );
}

export function FileText(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path
        d="M6.5 3.5H14.2L18.8 8.1V18.8C18.8 19.7 18 20.5 17.1 20.5H6.5C5.6 20.5 4.8 19.7 4.8 18.8V5.2C4.8 4.3 5.6 3.5 6.5 3.5Z"
        fill="currentColor"
        fillOpacity={0.18}
      />
      <path d="M14 3.5V8.3H18.8M8.5 12.2H15.2M8.5 15.8H13.5" />
    </BaseSvg>
  );
}

export function FileCheck(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path
        d="M6.5 3.5H14.2L18.8 8.1V18.8C18.8 19.7 18 20.5 17.1 20.5H6.5C5.6 20.5 4.8 19.7 4.8 18.8V5.2C4.8 4.3 5.6 3.5 6.5 3.5Z"
        fill="currentColor"
        fillOpacity={0.18}
      />
      <path d="M14 3.5V8.3H18.8M9.2 14.3L11.2 16.3L15 12.3" />
    </BaseSvg>
  );
}

export function FileCheck2(props: PremiumIconProps) {
  return <FileCheck {...props} />;
}

export function FileWarning(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path
        d="M6.5 3.5H14.2L18.8 8.1V18.8C18.8 19.7 18 20.5 17.1 20.5H6.5C5.6 20.5 4.8 19.7 4.8 18.8V5.2C4.8 4.3 5.6 3.5 6.5 3.5Z"
        fill="currentColor"
        fillOpacity={0.18}
      />
      <path d="M14 3.5V8.3H18.8M11.8 11.2V14.8" />
      <circle cx="11.8" cy="17.4" r="0.95" fill="currentColor" stroke="none" />
    </BaseSvg>
  );
}

export function WifiOff(props: PremiumIconProps) {
  return (
    <BaseSvg {...props}>
      <path d="M3.5 3.5L20.5 20.5" strokeWidth={1.9} />
      <path d="M10.5 5.2C14.7 4.8 18.8 6.4 21.5 9.3M2.5 9.3C4 7.7 5.8 6.5 7.8 5.8" />
      <path d="M6.2 13.2C7.4 12.1 8.8 11.4 10.4 11.1M15.8 12C16.6 12.4 17.2 12.9 17.8 13.5" />
      <circle cx="12" cy="18.2" r="1.4" fill="currentColor" />
    </BaseSvg>
  );
}
