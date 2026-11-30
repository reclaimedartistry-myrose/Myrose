'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  CreditCard,
  FileCheck2,
  LayoutDashboard,
  MailPlus,
  Users,
} from 'lucide-react';

const ADMIN_LINKS = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/admin/approved-emails', label: 'Approved Emails', icon: MailPlus },
  { href: '/admin/applications', label: 'Applications', icon: FileCheck2 },
  { href: '/admin/profiles', label: 'Profiles & Reports', icon: Users },
  { href: '/admin/payments', label: 'Payments & Pricing', icon: CreditCard },
  { href: '/admin/analytics', label: 'Analytics & Audit', icon: BarChart3 },
];

export function AdminNav() {
  const pathname = usePathname();

  return (
    <div className="border-b border-[#EFE4E6] bg-white">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex items-center gap-1 overflow-x-auto py-3">
          {ADMIN_LINKS.map((item) => {
            const Icon = item.icon;
            const active = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-burgundy-700 text-white shadow-sm'
                    : 'text-charcoal-secondary hover:bg-warmwhite-subtle hover:text-charcoal'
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
