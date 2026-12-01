'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  CalendarHeart,
  Crown,
  Headset,
  Heart,
  Info,
  LogOut,
  Menu,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from '@/components/PremiumIcons';
import { MembershipCountdown } from '@/components/MembershipCountdown';
import { buildAgentWhatsAppUrl } from '@/components/TalkToAgentFab';
import { showActionToast } from '@/components/ActionToast';
import type { ActiveMembershipInfo, SessionUser } from '@/lib/types';

interface NavbarProps {
  user: SessionUser | null;
  isAdmin: boolean;
  activeMembership: ActiveMembershipInfo | null;
}

function resolveScreenTitle(pathname: string): string {
  if (pathname.startsWith('/discover')) return 'Approved Roses';
  if (pathname.startsWith('/profiles/')) return 'Rose Profile';
  if (pathname.startsWith('/bookings')) return 'Booking Receipt';
  if (pathname.startsWith('/account/bookings')) return 'My Bookings';
  if (pathname.startsWith('/membership')) return '24h Daily Pass';
  if (pathname.startsWith('/checkout') || pathname.startsWith('/payment')) return 'Checkout';
  if (pathname.startsWith('/account')) return 'My Profile';
  if (pathname.startsWith('/member')) return 'Member Portal';
  if (pathname.startsWith('/admin')) return 'Admin Console';
  if (pathname.startsWith('/safety')) return 'Safety Centre';
  if (pathname === '/login') return 'Sign In';
  if (pathname === '/register') return 'Create Account';
  return 'MY ROSE';
}

export function Navbar({ user, isAdmin, activeMembership }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [fabOpen, setFabOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [scrollingActive, setScrollingActive] = useState(false);

  // Close menus whenever route changes and reset locked mobile stage scroll
  useEffect(() => {
    setFabOpen(false);
    setDrawerOpen(false);
    const stageEl = document.getElementById('myrose-stage');
    if (stageEl) stageEl.scrollTop = 0;
  }, [pathname]);

  // Track scroll elevation & soften floating Rose button while actively scrolling
  useEffect(() => {
    let scrollStopTimer = 0;
    const stageEl = document.getElementById('myrose-stage');
    const onScroll = () => {
      const top = Math.max(window.scrollY || 0, stageEl ? stageEl.scrollTop : 0);
      setScrolled(top > 12);
      setScrollingActive(true);
      window.clearTimeout(scrollStopTimer);
      scrollStopTimer = window.setTimeout(() => {
        setScrollingActive(false);
      }, 280);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    stageEl?.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      stageEl?.removeEventListener('scroll', onScroll);
      window.clearTimeout(scrollStopTimer);
    };
  }, [pathname]);

  // Close floating Rose menu on Escape
  useEffect(() => {
    if (!fabOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFabOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fabOpen]);

  // Keep the home page (/) a pure, distraction-free blank space with the center Rose
  if (pathname === '/') {
    return null;
  }

  // Floating Corner Rose Menu appears ONLY after the customer pays ₦3,000
  const showFloatingRoseMenu = Boolean(activeMembership);

  const handleSignOut = async () => {
    setDrawerOpen(false);
    setFabOpen(false);
    await fetch('/api/auth/logout', { method: 'POST' });
    showActionToast({
      tone: 'info',
      title: 'Signed out successfully',
      detail: 'Your session has been securely closed.',
    });
    router.push('/');
    router.refresh();
  };

  const screenTitle = resolveScreenTitle(pathname);

  const accountHref = !user
    ? '/login'
    : user.role === 'member'
      ? '/member/dashboard'
      : '/account';

  return (
    <>
      {/* TOP OBSIDIAN HEADER — SINGLE-LINE MOBILE GRID (NEVER WRAPS TITLE) */}
      <header
        className={`sticky top-0 z-30 shrink-0 transition-all duration-300 ${
          scrolled
            ? 'border-b border-[#FF85A2]/14 bg-[#0B0306]/95 shadow-[0_12px_32px_rgba(0,0,0,0.65)] backdrop-blur-2xl'
            : 'bg-[#0D0407]/85 backdrop-blur-xl'
        }`}
      >
        <div className="mx-auto grid h-12 max-w-5xl grid-cols-[auto_1fr_auto] items-center gap-2 px-3.5 sm:h-14 sm:px-6">
          {/* Left: Hamburger Drawer Trigger + Desktop Brand */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#E2BEC8] transition-all duration-200 hover:scale-105 hover:bg-white/10 hover:text-white active:scale-95"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link
              href="/"
              className="hidden whitespace-nowrap text-xs font-semibold tracking-[0.14em] text-[#FDA4BA] transition hover:text-white sm:inline-block"
            >
              MY ROSE
            </Link>
          </div>

          {/* Center: Screen Title (Never wraps on narrow mobile screens) */}
          <Link
            href="/"
            className="min-w-0 truncate text-center text-[15px] font-semibold tracking-[-0.015em] text-white transition hover:text-[#FDA4BA]"
          >
            {screenTitle}
          </Link>

          {/* Right: Countdown (Desktop) + Info + Account */}
          <div className="flex items-center justify-end gap-1">
            {activeMembership && (
              <Link href="/account/memberships" className="hidden md:inline-block">
                <MembershipCountdown expiresAt={activeMembership.expiresAt} compact />
              </Link>
            )}
            <Link
              href="/safety"
              aria-label="Safety & platform info"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#E2BEC8] transition-all duration-200 hover:scale-105 hover:bg-white/10 hover:text-white active:scale-95"
            >
              <Info className="h-4 w-4" />
            </Link>
            <Link
              href={user ? accountHref : '/login'}
              aria-label="Account & alerts"
              className="relative inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#E2BEC8] transition-all duration-200 hover:scale-105 hover:bg-white/10 hover:text-white active:scale-95"
            >
              <Bell className="h-4 w-4" />
              {activeMembership && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#F43F6E] ring-2 ring-[#0D0407]" />
              )}
            </Link>
          </div>
        </div>
      </header>

      {/* SLIDE-OUT VELVET MENU DRAWER */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-sm transition-opacity"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[84vw] flex-col justify-between overflow-y-auto border-r border-[#FF85A2]/18 bg-[#120409] p-5 shadow-2xl sm:w-80 sm:p-6">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <img
                    src="/images/center-rose.webp?v=3"
                    alt="My Rose"
                    className="h-9 w-9 shrink-0 object-contain drop-shadow-[0_4px_10px_rgba(244,63,110,0.45)]"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold tracking-wide text-white">
                      MY ROSE
                    </p>
                    <p className="truncate text-[11px] text-[#A97B89]">
                      Akwa Ibom • 18+ Private Club
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close menu"
                  className="shrink-0 rounded-full p-2 text-[#E2BEC8] transition hover:bg-white/10 hover:text-white active:scale-90"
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

              <nav className="mt-5 space-y-1 text-sm">
                {(user?.role === 'member'
                  ? [
                      { href: '/member/dashboard', label: 'Overview & Revenue' },
                      {
                        href: '/member/dashboard?tab=profile',
                        label: 'How Customers See Your Profile',
                      },
                      { href: '/member/application', label: 'Edit Profile Details' },
                      { href: '/member/status', label: 'Verification Status' },
                      { href: '/safety', label: 'Safety & Moderation' },
                      { href: '/privacy', label: 'Privacy Policy' },
                    ]
                  : [
                      { href: '/', label: 'Center Rose Home' },
                      ...(showFloatingRoseMenu || isAdmin
                        ? [
                            { href: '/discover', label: 'Browse Approved Roses' },
                            { href: '/account/bookings', label: 'My Rose Bookings' },
                          ]
                        : []),
                      { href: '/membership/paywall', label: '24-Hour Daily Pass (₦3,000)' },
                      ...(isAdmin ? [{ href: '/admin', label: 'Administrator Console' }] : []),
                      { href: '/safety', label: 'Safety & Moderation' },
                      { href: '/privacy', label: 'Privacy Policy' },
                      { href: '/terms', label: 'Terms & Conditions' },
                      { href: '/contact', label: 'Support & Enquiries' },
                    ]
                ).map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setDrawerOpen(false)}
                    className={`block rounded-xl px-3.5 py-2.5 text-[13px] font-medium transition-all duration-150 hover:translate-x-1 ${
                      pathname === item.href
                        ? 'border border-[#FF85A2]/25 bg-[#C81444]/30 text-white'
                        : 'text-[#E2BEC8] hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </Link>
                ))}

                <a
                  href={buildAgentWhatsAppUrl(user?.fullName)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setDrawerOpen(false)}
                  className="mt-2 flex items-center justify-between rounded-xl border border-[#FF85A2]/30 bg-gradient-to-r from-[#E11D48]/30 to-[#650924]/45 px-3.5 py-2.5 text-[13px] font-semibold text-white transition-all duration-150 hover:translate-x-1 hover:border-[#FDA4BA]"
                >
                  <span className="inline-flex items-center gap-2">
                    <Headset className="h-4 w-4 shrink-0 text-[#FDA4BA]" />
                    <span>Talk to an Agent</span>
                  </span>
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                </a>
              </nav>
            </div>

            <div className="mt-6 border-t border-[#FF85A2]/14 pt-4">
              {user ? (
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="flex w-full items-center justify-center gap-2 rounded-full border border-[#FF85A2]/25 bg-[#290813] py-2.5 text-xs font-semibold text-[#FFE4EC] transition hover:bg-[#3F0C1D] active:scale-95"
                >
                  <LogOut className="h-3.5 w-3.5 shrink-0" />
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

      {/* EXPANDABLE FLOATING CORNER ROSE BUTTON — APPEARS ONLY AFTER ₦3,000 PASS IS PAID */}
      {showFloatingRoseMenu && activeMembership && (
        <>
          {/* Soft Dim Backdrop when Expanded */}
          {fabOpen && (
            <div
              aria-hidden="true"
              onClick={() => setFabOpen(false)}
              className="fixed inset-0 z-40 bg-black/60 backdrop-blur-[3px] transition-opacity duration-200"
            />
          )}

          <nav
            aria-label="Primary bottom navigation"
            className={`pointer-events-none fixed bottom-4 right-3.5 z-50 flex max-w-[calc(100vw-1.75rem)] flex-col items-end gap-2 transition-all duration-300 sm:bottom-6 sm:right-6 ${
              scrollingActive && !fabOpen ? 'translate-y-1 scale-90 opacity-65' : 'scale-100 opacity-100'
            }`}
            style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
          >
            {/* Staggered Fan-Out Menu Pills — only mounted when open so right-side controls stay 100% clickable */}
            {fabOpen && (
              <div className="pointer-events-auto flex max-w-full flex-col items-end gap-2 transition-all duration-200">
                {/* Sign Out Quick Pill */}
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-2.5 rounded-full border border-white/15 bg-[#16040A]/95 px-4 py-2 text-xs font-medium text-[#FFD4E0] shadow-xl backdrop-blur-xl transition hover:-translate-x-1 hover:border-white/35 hover:text-white active:scale-95"
              >
                <span>Sign Out</span>
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-[#FDA4BA]">
                  <LogOut className="h-3.5 w-3.5" />
                </span>
              </button>

              {/* Talk to an Agent (Direct WhatsApp DM) */}
              <a
                href={buildAgentWhatsAppUrl(user?.fullName)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setFabOpen(false)}
                className="inline-flex items-center gap-2.5 rounded-full border border-[#FF85A2]/35 bg-[#1D050D]/95 px-4 py-2 text-xs font-semibold text-white shadow-xl backdrop-blur-xl transition hover:-translate-x-1 hover:border-[#F43F6E] active:scale-95"
              >
                <span>Talk to an Agent</span>
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500/25 text-emerald-300">
                  <Headset className="h-3.5 w-3.5" />
                </span>
              </a>

              {/* Admin Console (if Admin) */}
              {isAdmin && (
                <Link
                  href="/admin"
                  onClick={() => setFabOpen(false)}
                  className="inline-flex items-center gap-2.5 rounded-full border border-[#FF85A2]/25 bg-[#1D050D]/95 px-4 py-2 text-xs font-semibold text-white shadow-xl backdrop-blur-xl transition hover:-translate-x-1 hover:border-[#F43F6E] active:scale-95"
                >
                  <span>Admin Console</span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#C81444]/35 text-[#FDA4BA]">
                    <ShieldCheck className="h-3.5 w-3.5" />
                  </span>
                </Link>
              )}

              {/* Account */}
              <Link
                href={accountHref}
                onClick={() => setFabOpen(false)}
                className={`inline-flex items-center gap-2.5 rounded-full border px-4 py-2 text-xs font-semibold shadow-xl backdrop-blur-xl transition hover:-translate-x-1 active:scale-95 ${
                  pathname === '/account'
                    ? 'border-[#FDA4BA]/60 bg-[#C81444] text-white'
                    : 'border-[#FF85A2]/25 bg-[#1D050D]/95 text-white hover:border-[#F43F6E]'
                }`}
              >
                <span>My Account</span>
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/12 text-[#FFE4EC]">
                  <User className="h-3.5 w-3.5" />
                </span>
              </Link>

              {/* 24h Pass & Countdown */}
              <Link
                href="/account/memberships"
                onClick={() => setFabOpen(false)}
                className={`inline-flex items-center gap-2.5 rounded-full border px-4 py-2 text-xs font-semibold shadow-xl backdrop-blur-xl transition hover:-translate-x-1 active:scale-95 ${
                  pathname.startsWith('/account/memberships')
                    ? 'border-[#FDA4BA]/60 bg-[#C81444] text-white'
                    : 'border-[#FF85A2]/25 bg-[#1D050D]/95 text-white hover:border-[#F43F6E]'
                }`}
              >
                <div className="text-right leading-tight">
                  <span className="block text-xs font-semibold text-white">24h Pass Active</span>
                  <MembershipCountdown expiresAt={activeMembership.expiresAt} compact />
                </div>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#C81444]/40 text-[#FDA4BA]">
                  <Crown className="h-3.5 w-3.5" />
                </span>
              </Link>

              {/* My Rose Bookings */}
              <Link
                href="/account/bookings"
                onClick={() => setFabOpen(false)}
                className={`inline-flex items-center gap-2.5 rounded-full border px-4 py-2 text-xs font-semibold shadow-xl backdrop-blur-xl transition hover:-translate-x-1 active:scale-95 ${
                  pathname.startsWith('/account/bookings')
                    ? 'border-[#FDA4BA]/60 bg-[#C81444] text-white'
                    : 'border-[#FF85A2]/25 bg-[#1D050D]/95 text-white hover:border-[#F43F6E]'
                }`}
              >
                <span>My Bookings</span>
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#E11D48]/35 text-[#FDA4BA]">
                  <CalendarHeart className="h-3.5 w-3.5" />
                </span>
              </Link>

              {/* Saved Roses ♥ */}
              <Link
                href="/discover?saved=1"
                onClick={() => setFabOpen(false)}
                className="inline-flex items-center gap-2.5 rounded-full border border-[#FF85A2]/25 bg-[#1D050D]/95 px-4 py-2 text-xs font-semibold text-white shadow-xl backdrop-blur-xl transition hover:-translate-x-1 hover:border-[#F43F6E] active:scale-95"
              >
                <span>Saved Roses</span>
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#E11D48]/35 text-[#FDA4BA]">
                  <Heart className="h-3.5 w-3.5 fill-current" />
                </span>
              </Link>

              {/* All Approved Roses */}
              <Link
                href="/discover"
                onClick={() => setFabOpen(false)}
                className={`inline-flex items-center gap-2.5 rounded-full border px-4 py-2 text-xs font-semibold shadow-xl backdrop-blur-xl transition hover:-translate-x-1 active:scale-95 ${
                  pathname === '/discover'
                    ? 'border-[#FDA4BA]/65 bg-gradient-to-r from-[#EC295B] to-[#B8113D] text-white'
                    : 'border-[#FF85A2]/25 bg-[#1D050D]/95 text-white hover:border-[#F43F6E]'
                }`}
              >
                <span>All Roses</span>
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-white">
                  <Sparkles className="h-3.5 w-3.5" />
                </span>
              </Link>
              </div>
            )}

            {/* Corner Floating Rose Trigger Button */}
            <button
              type="button"
              onClick={() => setFabOpen((v) => !v)}
              aria-expanded={fabOpen}
              aria-label={fabOpen ? 'Close quick menu' : 'Open Rose menu'}
              className="pointer-events-auto group relative flex h-14 w-14 items-center justify-center rounded-full border border-[#FFA3BC]/45 bg-gradient-to-b from-[#E11D48] via-[#9E0E35] to-[#3B0615] shadow-[0_12px_32px_rgba(225,29,72,0.62)] ring-4 ring-[#0D0407]/85 transition-all duration-300 hover:scale-108 hover:shadow-[0_14px_38px_rgba(244,63,110,0.82)] active:scale-92"
            >
              {fabOpen ? (
                <X className="h-6 w-6 text-white transition-transform duration-200 rotate-0" />
              ) : (
                <img
                  src="/images/center-rose.webp?v=3"
                  alt=""
                  className="h-10 w-10 object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.45)] transition-transform duration-300 group-hover:scale-110"
                />
              )}
            </button>
          </nav>
        </>
      )}
    </>
  );
}
