'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Compass,
  Crown,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { MembershipCountdown } from '@/components/MembershipCountdown';
import type { ActiveMembershipInfo, SessionUser } from '@/lib/types';

interface NavbarProps {
  user: SessionUser | null;
  isAdmin: boolean;
  activeMembership: ActiveMembershipInfo | null;
}

export function Navbar({ user, isAdmin, activeMembership }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();

  const handleSignOut = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/');
    router.refresh();
  };

  return (
    <header className="sticky top-0 z-30 border-b border-[#EFE4E6] bg-warmwhite/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <img
            src="/icons/icon-192.png"
            alt="My Rose emblem"
            className="h-9 w-9 rounded-xl object-cover shadow-sm"
          />
          <div className="leading-tight">
            <span className="block font-serif text-xl font-bold tracking-wider text-burgundy-700">
              MY ROSE
            </span>
            <span className="hidden text-[10px] tracking-widest text-charcoal-muted sm:block">
              AKWA IBOM • NIGERIA
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-6 text-sm font-medium text-charcoal-secondary md:flex">
          <Link
            href="/discover"
            className={`transition-colors hover:text-burgundy-700 ${
              pathname.startsWith('/discover') ? 'font-semibold text-burgundy-700' : ''
            }`}
          >
            Discover
          </Link>
          <Link
            href="/membership/paywall"
            className={`transition-colors hover:text-burgundy-700 ${
              pathname.startsWith('/membership') ? 'font-semibold text-burgundy-700' : ''
            }`}
          >
            Daily Pass
          </Link>
          <Link
            href="/member/register"
            className={`transition-colors hover:text-burgundy-700 ${
              pathname.startsWith('/member') ? 'font-semibold text-burgundy-700' : ''
            }`}
          >
            Become a Rose
          </Link>
          <Link
            href="/safety"
            className={`transition-colors hover:text-burgundy-700 ${
              pathname === '/safety' ? 'font-semibold text-burgundy-700' : ''
            }`}
          >
            Safety
          </Link>
        </nav>

        <div className="flex items-center gap-2.5">
          {activeMembership && (
            <Link href="/account/memberships" className="hidden sm:inline-block">
              <MembershipCountdown expiresAt={activeMembership.expiresAt} compact />
            </Link>
          )}

          {!user ? (
            <>
              <Link
                href="/login"
                className="rounded-full px-3.5 py-2 text-sm font-medium text-charcoal hover:text-burgundy-700"
              >
                Sign In
              </Link>
              <Link
                href="/register"
                className="rounded-full bg-burgundy-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-burgundy-800"
              >
                Join 18+
              </Link>
            </>
          ) : (
            <div className="flex items-center gap-2">
              {isAdmin && (
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-1.5 rounded-full border border-burgundy-200 bg-burgundy-50 px-3.5 py-1.5 text-xs font-semibold text-burgundy-700 hover:bg-burgundy-100"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Admin
                </Link>
              )}

              {user.role === 'member' && (
                <Link
                  href="/member/dashboard"
                  className="inline-flex items-center gap-1.5 rounded-full border border-burgundy-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-burgundy-700 hover:bg-burgundy-50"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Member Hub
                </Link>
              )}

              {user.role === 'customer' && (
                <Link
                  href="/account"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E5D7DA] bg-white px-3.5 py-1.5 text-xs font-semibold text-charcoal hover:border-burgundy-300"
                >
                  <User className="h-3.5 w-3.5 text-burgundy-700" />
                  <span className="max-w-[96px] truncate">{user.fullName.split(' ')[0]}</span>
                </Link>
              )}

              <button
                type="button"
                onClick={handleSignOut}
                title="Sign out"
                className="inline-flex items-center justify-center rounded-full border border-[#E5D7DA] bg-white p-2 text-charcoal-secondary hover:border-burgundy-300 hover:text-burgundy-700"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile bottom tab navigation for native Android/iOS PWA feel */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t border-[#EFE4E6] bg-white/95 px-2 py-2 backdrop-blur-md md:hidden"
        style={{ paddingBottom: 'calc(0.5rem + env(safe-area-inset-bottom, 0px))' }}
      >
        <Link
          href="/"
          className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[11px] font-medium ${
            pathname === '/' ? 'text-burgundy-700' : 'text-charcoal-muted'
          }`}
        >
          <Sparkles className="h-4 w-4" />
          Home
        </Link>
        <Link
          href="/discover"
          className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[11px] font-medium ${
            pathname.startsWith('/discover') || pathname.startsWith('/profiles')
              ? 'text-burgundy-700'
              : 'text-charcoal-muted'
          }`}
        >
          <Compass className="h-4 w-4" />
          Discover
        </Link>
        <Link
          href={
            isAdmin
              ? '/admin'
              : user?.role === 'member'
                ? '/member/dashboard'
                : '/membership/paywall'
          }
          className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[11px] font-medium ${
            pathname.startsWith('/membership') || pathname.startsWith('/admin')
              ? 'text-burgundy-700'
              : 'text-charcoal-muted'
          }`}
        >
          {isAdmin ? <LayoutDashboard className="h-4 w-4" /> : <Crown className="h-4 w-4" />}
          {isAdmin ? 'Admin' : user?.role === 'member' ? 'Application' : '24h Pass'}
        </Link>
        <Link
          href="/safety"
          className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[11px] font-medium ${
            pathname === '/safety' ? 'text-burgundy-700' : 'text-charcoal-muted'
          }`}
        >
          <ShieldCheck className="h-4 w-4" />
          Safety
        </Link>
        <Link
          href={
            !user
              ? '/login'
              : isAdmin
                ? '/admin/analytics'
                : user.role === 'member'
                  ? '/member/status'
                  : '/account'
          }
          className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[11px] font-medium ${
            pathname.startsWith('/account') || pathname === '/login'
              ? 'text-burgundy-700'
              : 'text-charcoal-muted'
          }`}
        >
          <User className="h-4 w-4" />
          {user ? 'Account' : 'Sign In'}
        </Link>
      </nav>
    </header>
  );
}
