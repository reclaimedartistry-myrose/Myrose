'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  CalendarHeart,
  CreditCard,
  FileCheck2,
  LayoutDashboard,
  MailPlus,
  Users,
} from '@/components/PremiumIcons';
import { VaultPersistenceSync } from '@/components/VaultPersistenceSync';

const ADMIN_LINKS = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/admin/bookings', label: 'Bookings & 10% Split', icon: CalendarHeart },
  { href: '/admin/approved-emails', label: 'Approved Emails', icon: MailPlus },
  { href: '/admin/applications', label: 'Applications', icon: FileCheck2 },
  { href: '/admin/profiles', label: 'Profiles & Reports', icon: Users },
  { href: '/admin/payments', label: 'Payments & Pricing', icon: CreditCard },
  { href: '/admin/analytics', label: 'Analytics & Audit', icon: BarChart3 },
];

export function AdminNav() {
  const pathname = usePathname();

  return (
    <div className="border-b border-[#FF85A2]/15 bg-[#120409]/90 backdrop-blur-md">
      <VaultPersistenceSync scopeKey="admin_master" />
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex items-center gap-1.5 overflow-x-auto py-3">
          {ADMIN_LINKS.map((item) => {
            const Icon = item.icon;
            const active = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-all ${
                  active
                    ? 'velvet-pill-active'
                    : 'text-[#E2BEC8] hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
