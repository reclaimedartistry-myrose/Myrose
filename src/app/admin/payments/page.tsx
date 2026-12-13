'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, CreditCard, Save, Settings } from '@/components/PremiumIcons';
import { AdminNav } from '@/components/AdminNav';
import { showActionToast } from '@/components/ActionToast';
import type { PlatformSettings } from '@/lib/types';

export default function AdminPaymentManagementPage() {
  const router = useRouter();
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [payments, setPayments] = useState<Array<Record<string, unknown>>>([]);
  const [memberships, setMemberships] = useState<Array<Record<string, unknown>>>([]);
  const [paystackStatus, setPaystackStatus] = useState<{
    mode: 'live' | 'sandbox';
    publicKeyConfigured: boolean;
    publicKeyMasked: string | null;
    webhookUrl: string;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const loadData = async () => {
    const res = await fetch('/api/admin/settings');
    if (res.status === 403 || res.status === 401) {
      router.push('/admin/login');
      return;
    }
    const data = await res.json();
    setSettings(data.settings);
    setPayments(data.payments || []);
    setMemberships(data.memberships || []);
    if (data.paystackStatus) setPaystackStatus(data.paystackStatus);
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    setSavedNotice(null);

    const res = await fetch('/api/admin/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings),
    });
    const data = await res.json();
    setSaving(false);
    if (res.ok && data.settings) {
      setSettings(data.settings);
      setSavedNotice('Paywall configuration & administrator email updated immediately.');
      showActionToast({
        tone: 'success',
        title: 'Platform configuration saved',
        detail: 'Paywall price, pass duration, and notification settings updated.',
      });
    } else {
      showActionToast({
        tone: 'danger',
        title: 'Failed to save platform settings',
      });
    }
  };

  return (
    <div>
      <AdminNav />

      <div className="mx-auto max-w-6xl px-3.5 pb-24 pt-6 sm:px-6 sm:pb-12 sm:pt-8">
        <h1 className="text-xl font-bold leading-tight text-charcoal sm:text-3xl">
          Payment &amp; Daily Pass Configuration
        </h1>
        <p className="mt-1 text-xs text-charcoal-secondary sm:text-sm">
          Configure the Nigerian Naira (₦) daily pass price, duration, paywall copy, purchase
          availability, and administrator alert email.
        </p>

        {paystackStatus && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-400/35 bg-emerald-950/45 p-4 text-xs">
            <div className="flex min-w-0 items-center gap-2.5">
              <CreditCard className="h-4 w-4 shrink-0 text-emerald-300" />
              <div className="min-w-0">
                <p className="font-semibold text-white">
                  Paystack Gateway:{' '}
                  <span className="uppercase text-emerald-300">{paystackStatus.mode} MODE</span>
                  {paystackStatus.publicKeyMasked ? ` (${paystackStatus.publicKeyMasked})` : ''}
                </p>
                <p className="mt-0.5 text-[#FFD4E0]/80">
                  Powering both ₦3,000 24h Discovery Passes &amp; Approved Rose Site Bookings (Auto
                  10% Company Split).
                </p>
              </div>
            </div>
            <div className="min-w-0 max-w-full break-all rounded-xl border border-white/15 bg-black/35 px-3 py-1.5 font-mono text-[11px] text-[#FFD4E0]">
              Webhook: {paystackStatus.webhookUrl}
            </div>
          </div>
        )}

        {/* Configurable Paywall & Admin Email Form */}
        {settings && (
          <form onSubmit={handleSaveSettings} className="card-rose mt-6 p-6 sm:p-8">
            <div className="flex items-center gap-2 text-sm font-semibold text-charcoal">
              <Settings className="h-4 w-4 text-burgundy-700" />
              Live Paywall &amp; Notification Settings
            </div>

            {savedNotice && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-950/55 px-4 py-3 text-xs font-medium text-emerald-200">
                <CheckCircle2 className="h-4 w-4" />
                {savedNotice}
              </div>
            )}

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                  Daily Membership Price (₦ NGN)
                </label>
                <input
                  type="number"
                  min={100}
                  step={100}
                  required
                  value={settings.dailyMembershipPriceNgn}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      dailyMembershipPriceNgn: Number(e.target.value),
                    })
                  }
                  className="input-rose font-semibold tabular-nums"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                  Membership Duration (Hours)
                </label>
                <input
                  type="number"
                  min={1}
                  max={720}
                  required
                  value={settings.membershipDurationHours}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      membershipDurationHours: Number(e.target.value),
                    })
                  }
                  className="input-rose font-semibold tabular-nums"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                  Administrator Notification Email
                </label>
                <input
                  type="email"
                  required
                  value={settings.adminEmail}
                  onChange={(e) => setSettings({ ...settings, adminEmail: e.target.value })}
                  className="input-rose font-mono text-xs"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                  Payment Description
                </label>
                <input
                  type="text"
                  required
                  value={settings.paymentDescription}
                  onChange={(e) =>
                    setSettings({ ...settings, paymentDescription: e.target.value })
                  }
                  className="input-rose"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                  Promotional Text
                </label>
                <textarea
                  rows={2}
                  required
                  value={settings.promotionalText}
                  onChange={(e) =>
                    setSettings({ ...settings, promotionalText: e.target.value })
                  }
                  className="input-rose"
                />
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-white/14 pt-5">
              <label className="flex cursor-pointer items-center gap-3 text-sm font-medium text-charcoal">
                <input
                  type="checkbox"
                  checked={settings.membershipAvailable}
                  onChange={(e) =>
                    setSettings({ ...settings, membershipAvailable: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-burgundy-300 text-burgundy-700"
                />
                Daily Membership Available for Customer Purchase
              </label>

              <button type="submit" disabled={saving} className="btn-burgundy">
                <Save className="h-4 w-4" />
                {saving ? 'Saving...' : 'Save Configuration'}
              </button>
            </div>
          </form>
        )}

        {/* Paystack Transactions Table */}
        <div className="card-rose mt-8 overflow-hidden">
          <div className="flex items-center gap-2 border-b border-white/14 px-6 py-4">
            <CreditCard className="h-4 w-4 text-burgundy-700" />
            <h2 className="text-xl font-bold text-charcoal">
              Paystack Payment Transactions ({payments.length})
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-warmwhite-subtle text-xs uppercase text-charcoal-secondary">
                <tr>
                  <th className="px-5 py-3">Reference</th>
                  <th className="px-5 py-3">Customer</th>
                  <th className="px-5 py-3">Amount (NGN)</th>
                  <th className="px-5 py-3">Channel</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Verified At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {payments.map((p) => (
                  <tr key={String(p.id)}>
                    <td className="px-5 py-3.5 font-mono text-xs text-charcoal">
                      {String(p.reference)}
                    </td>
                    <td className="px-5 py-3.5 text-xs">
                      <span className="font-semibold text-charcoal">{String(p.user_name)}</span>
                      <span className="block text-charcoal-muted">{String(p.user_email)}</span>
                    </td>
                    <td className="px-5 py-3.5 font-semibold tabular-nums text-charcoal">
                      ₦{Number(p.amount_ngn).toLocaleString()}
                    </td>
                    <td className="px-5 py-3.5 text-xs capitalize text-charcoal-secondary">
                      {String(p.channel || 'paystack')}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                          p.status === 'success'
                            ? 'bg-emerald-950/55 text-emerald-300'
                            : 'bg-amber-950/55 text-amber-300'
                        }`}
                      >
                        {String(p.status)}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-charcoal-muted">
                      {p.verified_at
                        ? new Date(String(p.verified_at)).toLocaleString()
                        : 'Pending'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Active & Expired Daily Memberships */}
        <div className="card-rose mt-8 overflow-hidden">
          <div className="border-b border-white/14 px-6 py-4">
            <h2 className="text-xl font-bold text-charcoal">
              Customer Daily Memberships ({memberships.length})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-warmwhite-subtle text-xs uppercase text-charcoal-secondary">
                <tr>
                  <th className="px-5 py-3">Customer</th>
                  <th className="px-5 py-3">Activated</th>
                  <th className="px-5 py-3">Expires</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {memberships.map((m) => (
                  <tr key={String(m.id)}>
                    <td className="px-5 py-3 text-xs">
                      <strong className="text-charcoal">{String(m.user_name)}</strong> (
                      {String(m.user_email)})
                    </td>
                    <td className="px-5 py-3 text-xs text-charcoal-secondary">
                      {new Date(String(m.starts_at)).toLocaleString()}
                    </td>
                    <td className="px-5 py-3 text-xs text-charcoal-secondary">
                      {new Date(String(m.expires_at)).toLocaleString()}
                    </td>
                    <td className="px-5 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                          m.status === 'active'
                            ? 'bg-emerald-950/55 text-emerald-300'
                            : 'bg-warmwhite-subtle text-charcoal-muted'
                        }`}
                      >
                        {String(m.status)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
