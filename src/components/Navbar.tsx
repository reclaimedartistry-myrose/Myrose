'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  ChevronDown,
  Crown,
  Info,
  LogOut,
  Menu,
  Radio,
  ShieldCheck,
  User,
  Wifi,
  X,
} from 'lucide-react';
import { MembershipCountdown } from '@/components/MembershipCountdown';
import type { ActiveMembershipInfo, SessionUser } from '@/lib/types';

interface NavbarProps {
  user: SessionUser | null;
  isAdmin: boolean;
  activeMembership: ActiveMembershipInfo | null;
}

function resolveScreenTitle(pathname: string, user: SessionUser | null): string {
  if (pathname === '/') return user ? 'Dashboard' : 'MY ROSE';
  if (pathname.startsWith('/discover')) return 'Discovery';
  if (pathname.startsWith('/profiles/')) return 'Member Profile';
  if (pathname.startsWith('/membership')) return 'Daily Pass';
  if (pathname.startsWith('/checkout') || pathname.startsWith('/payment')) return 'Checkout';
  if (pathname.startsWith('/account')) return 'My Profile';
  if (pathname.startsWith('/member')) return 'Member Portal';
  if (pathname.startsWith('/admin')) return 'Admin Console';
  if (pathname.startsWith('/safety')) return 'Safety Centre';
  return 'MY ROSE';
}

export function Navbar({ user, isAdmin, activeMembership }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Keep the home page (/) a pure, distraction-free blank space with the center Rose
  if (pathname === '/') {
    return null;
  }

  const handleSignOut = async () => {
    setDrawerOpen(false);
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/');
    router.refresh();
  };

  const screenTitle = resolveScreenTitle(pathname, user);

  const primaryHref = !user
    ? '/'
    : user.role === 'member'
      ? '/member/dashboard'
      : activeMembership || isAdmin
        ? '/discover'
        : '/membership/paywall';

  const accountHref = !user
    ? '/login'
    : user.role === 'member'
      ? '/member/dashboard'
      : '/account';

  const isHomeActive = pathname === '/';
  const isDiscoverActive =
    pathname.startsWith('/discover') || pathname.startsWith('/profiles/');
  const isPassActive =
    pathname.startsWith('/membership') ||
    pathname.startsWith('/checkout') ||
    pathname.startsWith('/payment');
  const isAccountActive =
    pathname.startsWith('/account') ||
    pathname.startsWith('/member') ||
    pathname === '/login' ||
    pathname === '/register';
  const isRightEndActive = isAdmin
    ? pathname.startsWith('/admin')
    : pathname.startsWith('/safety');

  return (
    <>
      {/* TOP OBSIDIAN APP CHROME (matches reference header + sub-tabs) */}
      <header className="sticky top-0 z-30 bg-[#0D0407]/95 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
          {/* Left: Hamburger Drawer Trigger */}
          <div className="flex w-24 items-center gap-2">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#E2BEC8] transition hover:bg-white/10 hover:text-white"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link
              href="/"
              className="hidden text-xs font-semibold tracking-[0.14em] text-[#FDA4BA] sm:inline-block"
            >
              MY ROSE
            </Link>
          </div>

          {/* Center: Clean Consistent Screen Title */}
          <Link
            href="/"
            className="text-[15px] font-semibold tracking-[-0.015em] text-white"
          >
            {screenTitle}
          </Link>

          {/* Right: Info & Notification / Active Pass Indicator */}
          <div className="flex w-24 items-center justify-end gap-1.5">
            {activeMembership && (
              <Link href="/account/memberships" className="hidden md:inline-block">
                <MembershipCountdown expiresAt={activeMembership.expiresAt} compact />
              </Link>
            )}
            <Link
              href="/safety"
              aria-label="Safety & platform info"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#E2BEC8] transition hover:bg-white/10 hover:text-white"
            >
              <Info className="h-4 w-4" />
            </Link>
            <Link
              href={user ? accountHref : '/login'}
              aria-label="Account & alerts"
              className="relative inline-flex h-8 w-8 items-center justify-center rounded-full text-[#E2BEC8] transition hover:bg-white/10 hover:text-white"
            >
              <Bell className="h-4 w-4" />
              {(activeMembership || isAdmin) && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#F43F6E] ring-2 ring-[#0D0407]" />
              )}
            </Link>
          </div>
        </div>

        {/* Sub-tab switcher directly under header with glowing crimson caret (matches PROFILE • RECENT) */}
        <div className="mx-auto flex max-w-md items-start justify-center gap-6 pb-2.5 pt-0.5 text-[11px] font-semibold uppercase tracking-[0.14em]">
          <Link
            href={user ? '/' : '/'}
            className={`flex flex-col items-center gap-0.5 transition ${
              isHomeActive || (!isDiscoverActive && !user && pathname !== '/register')
                ? 'text-[#F43F6E]'
                : 'text-[#A97B89] hover:text-[#FFE4EC]'
            }`}
          >
            <span>{user ? 'CONCIERGE' : 'SIGN IN'}</span>
            {(isHomeActive || (!isDiscoverActive && !user && pathname !== '/register')) && (
              <ChevronDown className="-mt-1 h-3 w-3 text-[#F43F6E]" />
            )}
          </Link>

          <span className="mt-0.5 text-[#5E3543]">•</span>

          <Link
            href={user ? '/discover' : '/register'}
            className={`flex flex-col items-center gap-0.5 transition ${
              isDiscoverActive || (!user && pathname === '/register')
                ? 'text-[#F43F6E]'
                : 'text-[#A97B89] hover:text-[#FFE4EC]'
            }`}
          >
            <span>{user ? 'DISCOVER' : 'REGISTER'}</span>
            {(isDiscoverActive || (!user && pathname === '/register')) && (
              <ChevronDown className="-mt-1 h-3 w-3 text-[#F43F6E]" />
            )}
          </Link>

          {isAdmin && (
            <>
              <span className="mt-0.5 text-[#5E3543]">•</span>
              <Link
                href="/admin"
                className={`flex flex-col items-center gap-0.5 transition ${
                  pathname.startsWith('/admin')
                    ? 'text-[#F43F6E]'
                    : 'text-[#A97B89] hover:text-[#FFE4EC]'
                }`}
              >
                <span>ADMIN</span>
                {pathname.startsWith('/admin') && (
                  <ChevronDown className="-mt-1 h-3 w-3 text-[#F43F6E]" />
                )}
              </Link>
            </>
          )}
        </div>
      </header>

      {/* SLIDE-OUT VELVET MENU DRAWER */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-80 max-w-[85vw] flex-col justify-between border-r border-[#FF85A2]/18 bg-[#120409] p-6 shadow-2xl">
            <div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <img
                    src="/icons/icon-192.png"
                    alt="My Rose"
                    className="h-9 w-9 rounded-full object-cover ring-2 ring-[#F43F6E]/40"
                  />
                  <div>
                    <p className="text-sm font-semibold tracking-wide text-white">MY ROSE</p>
                    <p className="text-[11px] text-[#A97B89]">Akwa Ibom • 18+ Private Club</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close menu"
                  className="rounded-full p-2 text-[#E2BEC8] hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {user && (
                <div className="mt-5 rounded-2xl border border-[#FF85A2]/18 bg-[#220710] p-3.5">
                  <p className="truncate text-sm font-semibold text-white">{user.fullName}</p>
                  <p className="truncate text-xs text-[#E2BEC8]">{user.email}</p>
                  {activeMembership && (
                    <div className="mt-2.5">
                      <MembershipCountdown expiresAt={activeMembership.expiresAt} compact />
                    </div>
                  )}
                </div>
              )}

              <nav className="mt-6 space-y-1 text-sm">
                {[
                  { href: '/', label: user ? 'Location Concierge' : 'Sign In / Arrival' },
                  { href: '/discover', label: 'Browse Verified Roses' },
                  { href: '/membership/paywall', label: '24-Hour Daily Pass' },
                  { href: '/member/register', label: 'Invited Female Member Portal' },
                  ...(isAdmin ? [{ href: '/admin', label: 'Administrator Console' }] : []),
                  { href: '/safety', label: 'Safety & Moderation' },
                  { href: '/privacy', label: 'Privacy Policy' },
                  { href: '/terms', label: 'Terms & Conditions' },
                  { href: '/contact', label: 'Support & Enquiries' },
                ].map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setDrawerOpen(false)}
                    className={`block rounded-xl px-3.5 py-2.5 font-medium transition ${
                      pathname === item.href
                        ? 'bg-[#C81444]/30 text-white border border-[#FF85A2]/25'
                        : 'text-[#E2BEC8] hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>
            </div>

            <div className="border-t border-[#FF85A2]/14 pt-4">
              {user ? (
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="flex w-full items-center justify-center gap-2 rounded-full border border-[#FF85A2]/25 bg-[#290813] py-2.5 text-xs font-semibold text-[#FFE4EC] hover:bg-[#3F0C1D]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              ) : (
                <Link
                  href="/admin/login"
                  onClick={() => setDrawerOpen(false)}
                  className="block text-center text-xs font-medium text-[#A97B89] hover:text-white"
                >
                  Staff Administrator Sign-In →
                </Link>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* FIXED BOTTOM SCREEN MENU BAR WITH CENTER RAISED GLOWING ORB (matches reference bottom dock) */}
      <nav
        aria-label="Primary bottom navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#FF7A9C]/14 bg-[#0B0306]/95 backdrop-blur-2xl"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <div className="mx-auto grid h-[68px] max-w-xl grid-cols-5 items-center px-3 sm:px-6">
          {/* Slot 1: Concierge / Discovery Status */}
          <Link
            href="/"
            className={`flex flex-col items-center justify-center gap-1 transition ${
              isHomeActive ? 'text-white' : 'text-[#A97B89] hover:text-[#FFE4EC]'
            }`}
          >
            <div className="flex items-center gap-1.5">
              <Radio
                className={`h-4 w-4 ${
                  isHomeActive || user ? 'text-[#F43F6E]' : 'text-[#A97B89]'
                }`}
              />
              <span className="text-[9px] font-semibold uppercase tracking-[0.08em] text-[#A97B89]">
                {user ? 'MODE' : 'ENTRY'}
              </span>
            </div>
            <span className="text-[11px] font-semibold tracking-tight">
              {user ? 'Concierge' : 'Sign In'}
            </span>
          </Link>

          {/* Slot 2: 24h Daily Pass */}
          <Link
            href="/membership/paywall"
            className={`flex flex-col items-center justify-center gap-1 transition ${
              isPassActive ? 'text-white' : 'text-[#A97B89] hover:text-[#FFE4EC]'
            }`}
          >
            <Crown
              className={`h-4 w-4 ${
                activeMembership || isPassActive ? 'text-[#F43F6E]' : 'text-[#A97B89]'
              }`}
            />
            <span className="text-[11px] font-semibold tracking-tight">
              {activeMembership ? 'Pass On' : '24h Pass'}
            </span>
          </Link>

          {/* Slot 3 (CENTER): Raised 3D Glowing Orb (matches reference PING orb!) */}
          <div className="flex justify-center">
            <Link
              href={primaryHref}
              aria-label="Meet a Rose / Open Discovery"
              className="group relative -mt-8 flex h-[72px] w-[72px] items-center justify-center rounded-full ping-orb ring-[6px] ring-[#0B0306] transition-transform duration-200 hover:scale-105 active:scale-95"
            >
              <span className="pointer-events-none absolute inset-1.5 rounded-full border border-white/20" />
              <span className="flex items-center gap-1 text-[11px] font-semibold tracking-[0.12em] text-white">
                <span className="text-white/60 text-xs">((</span>
                ROSE
                <span className="text-white/60 text-xs">))</span>
              </span>
            </Link>
          </div>

          {/* Slot 4: Account / Profile */}
          <Link
            href={accountHref}
            className={`flex flex-col items-center justify-center gap-1 transition ${
              isAccountActive ? 'text-white' : 'text-[#A97B89] hover:text-[#FFE4EC]'
            }`}
          >
            <User
              className={`h-4 w-4 ${
                isAccountActive ? 'text-[#F43F6E]' : 'text-[#A97B89]'
              }`}
            />
            <span className="text-[11px] font-semibold tracking-tight">
              {user?.role === 'member' ? 'Portal' : 'Profile'}
            </span>
          </Link>

          {/* Slot 5: Admin (if admin) OR Active Status / Safety */}
          <Link
            href={isAdmin ? '/admin' : '/safety'}
            className={`flex flex-col items-center justify-center gap-1 transition ${
              isRightEndActive ? 'text-white' : 'text-[#A97B89] hover:text-[#FFE4EC]'
            }`}
          >
            <div className="flex items-center gap-1">
              {isAdmin ? (
                <ShieldCheck className="h-4 w-4 text-[#F43F6E]" />
              ) : (
                <Wifi
                  className={`h-4 w-4 ${
                    activeMembership ? 'text-[#F43F6E]' : 'text-[#A97B89]'
                  }`}
                />
              )}
            </div>
            <span className="text-[11px] font-semibold tracking-tight">
              {isAdmin ? 'Admin' : activeMembership ? 'Active' : 'Safety'}
            </span>
          </Link>
        </div>
      </nav>
    </>
  );
}
