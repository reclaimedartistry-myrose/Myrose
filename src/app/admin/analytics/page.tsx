'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AdminNav } from '@/components/AdminNav';

interface TrendPoint {
  date: string;
  label: string;
  purchases: number;
  revenueNgn: number;
}

interface AnalyticsBundle {
  metrics: {
    totalCustomers: number;
    totalFemaleMembers: number;
    totalApprovedProfiles: number;
    pendingApplications: number;
    rejectedApplications: number;
    suspendedProfiles: number;
    awaitingRegistrations: number;
    activeMemberships: number;
    expiredMemberships: number;
    totalPaymentTransactions: number;
    totalRevenueNgn: number;
    dailyRevenueNgn: number;
    openReports: number;
  };
  trendDays: TrendPoint[];
  recentRegistrations: Array<Record<string, unknown>>;
  recentPayments: Array<Record<string, unknown>>;
  auditLogs: Array<Record<string, unknown>>;
  recentNotifications: Array<Record<string, unknown>>;
}

export default function AdminAnalyticsPage() {
  const router = useRouter();
  const [data, setData] = useState<AnalyticsBundle | null>(null);

  useEffect(() => {
    fetch('/api/admin/analytics')
      .then((res) => {
        if (res.status === 403 || res.status === 401) {
          router.push('/admin/login');
          return null;
        }
        return res.json();
      })
      .then((d) => {
        if (d) setData(d);
      });
  }, [router]);

  if (!data) {
    return (
      <div>
        <AdminNav />
        <div className="p-12 text-center text-sm text-charcoal-secondary">
          Loading platform analytics...
        </div>
      </div>
    );
  }

  const m = data.metrics;
  const maxRev = Math.max(1000, ...data.trendDays.map((d) => d.revenueNgn));
  const maxPurchases = Math.max(1, ...data.trendDays.map((d) => d.purchases));

  const metricCards = [
    { label: 'Total Registered Customers', value: m.totalCustomers.toLocaleString() },
    { label: 'Total Registered Female Members', value: m.totalFemaleMembers.toLocaleString() },
    { label: 'Total Approved Profiles', value: m.totalApprovedProfiles.toLocaleString() },
    { label: 'Pending Applications', value: m.pendingApplications.toLocaleString() },
    { label: 'Rejected Applications', value: m.rejectedApplications.toLocaleString() },
    { label: 'Suspended Profiles', value: m.suspendedProfiles.toLocaleString() },
    { label: 'Active Daily Memberships', value: m.activeMemberships.toLocaleString() },
    { label: 'Expired Memberships', value: m.expiredMemberships.toLocaleString() },
    { label: 'Total Payment Transactions', value: m.totalPaymentTransactions.toLocaleString() },
    { label: 'Total Revenue (NGN)', value: `₦${m.totalRevenueNgn.toLocaleString()}` },
    { label: 'Daily Revenue (Last 24h)', value: `₦${m.dailyRevenueNgn.toLocaleString()}` },
    { label: 'Awaiting Email Registrations', value: m.awaitingRegistrations.toLocaleString() },
  ];

  return (
    <div>
      <AdminNav />

      <div className="mx-auto max-w-6xl px-3.5 pb-24 pt-6 sm:px-6 sm:pb-12 sm:pt-8">
        <h1 className="text-xl font-bold leading-tight text-charcoal sm:text-3xl">
          Platform Analytics &amp; Audit Trail
        </h1>
        <p className="mt-1 text-xs text-charcoal-secondary sm:text-sm">
          Real-time performance metrics, Naira revenue trends, membership purchases, and security
          audit records.
        </p>

        {/* All Required KPI Metrics */}
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {metricCards.map((item) => (
            <div key={item.label} className="card-rose min-w-0 p-3.5 sm:p-5">
              <span className="block text-[11px] font-medium leading-snug text-charcoal-secondary sm:text-xs">
                {item.label}
              </span>
              <p className="mt-1.5 truncate text-xl font-bold tabular-nums text-charcoal sm:text-3xl">
                {item.value}
              </p>
            </div>
          ))}
        </div>

        {/* Charts: Revenue Trends & Membership Purchases */}
        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="card-rose p-6">
            <h2 className="text-xl font-bold text-charcoal">
              14-Day Revenue Trend (₦ NGN)
            </h2>
            <p className="text-xs text-charcoal-secondary">
              Verified Paystack Naira settlements per day
            </p>
            <div className="mt-6 flex h-48 items-end gap-2 border-b border-white/14 pb-2">
              {data.trendDays.map((pt) => {
                const heightPct = Math.max(4, Math.round((pt.revenueNgn / maxRev) * 100));
                return (
                  <div
                    key={pt.date}
                    className="group relative flex flex-1 flex-col items-center justify-end h-full"
                    title={`${pt.label}: ₦${pt.revenueNgn.toLocaleString()}`}
                  >
                    <div
                      style={{ height: `${heightPct}%` }}
                      className={`w-full rounded-t-lg transition-all ${
                        pt.revenueNgn > 0 ? 'bg-burgundy-700' : 'bg-warmwhite-muted'
                      }`}
                    />
                  </div>
                );
              })}
            </div>
            <div className="mt-2 flex justify-between text-[10px] text-charcoal-muted">
              <span>{data.trendDays[0]?.label}</span>
              <span>{data.trendDays[Math.floor(data.trendDays.length / 2)]?.label}</span>
              <span>{data.trendDays[data.trendDays.length - 1]?.label}</span>
            </div>
          </div>

          <div className="card-rose p-6">
            <h2 className="text-xl font-bold text-charcoal">
              14-Day Daily Membership Purchases
            </h2>
            <p className="text-xs text-charcoal-secondary">
              Activated 24-hour customer passes per day
            </p>
            <div className="mt-6 flex h-48 items-end gap-2 border-b border-white/14 pb-2">
              {data.trendDays.map((pt) => {
                const heightPct = Math.max(4, Math.round((pt.purchases / maxPurchases) * 100));
                return (
                  <div
                    key={pt.date}
                    className="flex flex-1 flex-col items-center justify-end h-full"
                    title={`${pt.label}: ${pt.purchases} pass(es)`}
                  >
                    <div
                      style={{ height: `${heightPct}%` }}
                      className={`w-full rounded-t-lg ${
                        pt.purchases > 0 ? 'bg-dustyrose' : 'bg-warmwhite-muted'
                      }`}
                    />
                  </div>
                );
              })}
            </div>
            <div className="mt-2 flex justify-between text-[10px] text-charcoal-muted">
              <span>{data.trendDays[0]?.label}</span>
              <span>{data.trendDays[Math.floor(data.trendDays.length / 2)]?.label}</span>
              <span>{data.trendDays[data.trendDays.length - 1]?.label}</span>
            </div>
          </div>
        </div>

        {/* Recent Registrations & Recent Payments */}
        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="card-rose min-w-0 p-5 sm:p-6">
            <h2 className="text-lg font-bold text-charcoal sm:text-xl">Recent Registrations</h2>
            <ul className="mt-4 divide-y divide-white/10 text-xs">
              {data.recentRegistrations.map((u) => (
                <li key={String(u.id)} className="flex items-center justify-between gap-2 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-charcoal">{String(u.full_name)}</p>
                    <p className="truncate text-charcoal-muted">
                      {String(u.email)} • {String(u.preferred_location)}
                    </p>
                  </div>
                  <span className="shrink-0 whitespace-nowrap rounded-full bg-warmwhite-subtle px-2.5 py-0.5 font-semibold capitalize text-burgundy-700">
                    {String(u.role)}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="card-rose min-w-0 p-5 sm:p-6">
            <h2 className="text-lg font-bold text-charcoal sm:text-xl">Recent Payments</h2>
            <ul className="mt-4 divide-y divide-white/10 text-xs">
              {data.recentPayments.map((p) => (
                <li key={String(p.id)} className="flex items-center justify-between gap-2 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-charcoal">
                      ₦{Number(p.amount_ngn).toLocaleString()} — {String(p.user_name)}
                    </p>
                    <p className="truncate font-mono text-charcoal-muted">{String(p.reference)}</p>
                  </div>
                  <span
                    className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 font-semibold capitalize ${
                      p.status === 'success'
                        ? 'bg-emerald-950/55 text-emerald-300'
                        : 'bg-amber-950/55 text-amber-300'
                    }`}
                  >
                    {String(p.status)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Audit Logs & Notification Outbox */}
        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="card-rose p-6">
            <h2 className="text-xl font-bold text-charcoal">
              Administrative Audit Logs
            </h2>
            <ul className="mt-4 max-h-80 divide-y divide-white/10 overflow-y-auto text-xs">
              {data.auditLogs.map((log) => (
                <li key={String(log.id)} className="py-2.5">
                  <div className="flex justify-between">
                    <strong className="font-mono text-burgundy-700">{String(log.action)}</strong>
                    <span className="text-charcoal-muted">
                      {new Date(String(log.created_at)).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-charcoal-secondary">
                    Admin: {String(log.admin_email || 'System')} • Target:{' '}
                    {String(log.target_type)}
                  </p>
                </li>
              ))}
            </ul>
          </div>

          <div className="card-rose p-6">
            <h2 className="text-xl font-bold text-charcoal">
              Automated Email Notification Log
            </h2>
            <ul className="mt-4 max-h-80 divide-y divide-white/10 overflow-y-auto text-xs">
              {data.recentNotifications.map((n) => (
                <li key={String(n.id)} className="py-2.5">
                  <div className="flex justify-between gap-2">
                    <strong className="text-charcoal">{String(n.subject)}</strong>
                    <span className="shrink-0 text-charcoal-muted">
                      {new Date(String(n.created_at)).toLocaleTimeString()}
                    </span>
                  </div>
                  <p className="text-charcoal-secondary">
                    To: {String(n.recipient_email)} • Event: {String(n.event_type)}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
