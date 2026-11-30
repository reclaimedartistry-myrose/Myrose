import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeft, CheckCircle2, Clock, CreditCard, Crown } from '@/components/PremiumIcons';
import { getAuthContext } from '@/lib/auth';
import { getDb, listPaymentsForUser } from '@/lib/db';
import { MembershipCountdown } from '@/components/MembershipCountdown';

export default async function MembershipHistoryPage() {
  const ctx = await getAuthContext();
  if (!ctx.user) {
    redirect('/login?next=/account/memberships');
  }

  const db = getDb();
  const memberships = db
    .prepare(`SELECT * FROM memberships WHERE user_id = ? ORDER BY created_at DESC`)
    .all(ctx.user.id) as Array<Record<string, unknown>>;
  const payments = listPaymentsForUser(ctx.user.id);

  return (
    <div className="mx-auto max-w-4xl px-3.5 pb-24 pt-6 sm:px-6 sm:pb-12 sm:pt-10">
      <Link
        href="/account"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-burgundy-700 hover:underline"
      >
        <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
        Back to Account
      </Link>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-bold leading-tight text-charcoal sm:text-3xl">
            Membership &amp; Payment History
          </h1>
          <p className="mt-1 text-xs text-charcoal-secondary sm:text-sm">
            Complete record of your 24-hour My Rose passes and Paystack NGN transactions.
          </p>
        </div>

        <Link href="/membership/paywall" className="btn-burgundy shrink-0 whitespace-nowrap text-xs">
          <Crown className="h-4 w-4 shrink-0" />
          {ctx.activeMembership ? 'Renew Daily Pass' : 'Purchase 24-Hour Pass'}
        </Link>
      </div>

      {ctx.activeMembership && (
        <div className="mt-6 rounded-2xl border border-burgundy-200 bg-[#22060F]/85 p-5 shadow-rose">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-burgundy-700">
                Currently Active Pass
              </p>
              <p className="mt-1 text-sm text-charcoal-secondary">
                Valid until{' '}
                <strong className="text-charcoal">
                  {new Date(ctx.activeMembership.expiresAt).toLocaleString()}
                </strong>
              </p>
            </div>
            <MembershipCountdown expiresAt={ctx.activeMembership.expiresAt} />
          </div>
        </div>
      )}

      {/* Memberships List */}
      <div className="card-rose mt-8 overflow-hidden">
        <div className="border-b border-white/14 px-6 py-4">
          <h2 className="text-xl font-bold text-charcoal">Daily Access Passes</h2>
        </div>
        {memberships.length === 0 ? (
          <p className="p-6 text-sm text-charcoal-secondary">
            You have not activated a daily membership pass yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-warmwhite-subtle text-xs uppercase text-charcoal-secondary">
                <tr>
                  <th className="whitespace-nowrap px-4 py-3 sm:px-6">Activated</th>
                  <th className="whitespace-nowrap px-4 py-3 sm:px-6">Expires (Exact 24h)</th>
                  <th className="whitespace-nowrap px-4 py-3 sm:px-6">Duration</th>
                  <th className="whitespace-nowrap px-4 py-3 sm:px-6">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {memberships.map((m) => {
                  const isLive =
                    String(m.status) === 'active' &&
                    new Date(String(m.expires_at)).getTime() > Date.now();
                  return (
                    <tr key={String(m.id)}>
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs text-charcoal sm:px-6">
                        {new Date(String(m.starts_at)).toLocaleString()}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs text-charcoal sm:px-6">
                        {new Date(String(m.expires_at)).toLocaleString()}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs tabular-nums text-charcoal-secondary sm:px-6">
                        {Number(m.duration_hours)} hours
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 sm:px-6">
                        {isLive ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-950/55 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
                            <CheckCircle2 className="h-3 w-3" /> Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-warmwhite-subtle px-2.5 py-0.5 text-xs font-medium text-charcoal-muted">
                            <Clock className="h-3 w-3" /> Expired
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Paystack Payments Table */}
      <div className="card-rose mt-8 overflow-hidden">
        <div className="flex items-center gap-2 border-b border-white/14 px-6 py-4">
          <CreditCard className="h-4 w-4 text-burgundy-700" />
          <h2 className="text-xl font-bold text-charcoal">Paystack Transactions</h2>
        </div>
        {payments.length === 0 ? (
          <p className="p-6 text-sm text-charcoal-secondary">No payment transactions recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-warmwhite-subtle text-xs uppercase text-charcoal-secondary">
                <tr>
                  <th className="whitespace-nowrap px-4 py-3 sm:px-6">Reference</th>
                  <th className="whitespace-nowrap px-4 py-3 sm:px-6">Amount (NGN)</th>
                  <th className="whitespace-nowrap px-4 py-3 sm:px-6">Channel</th>
                  <th className="whitespace-nowrap px-4 py-3 sm:px-6">Status</th>
                  <th className="whitespace-nowrap px-4 py-3 sm:px-6">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs text-charcoal sm:px-6">{p.reference}</td>
                    <td className="whitespace-nowrap px-4 py-3.5 font-semibold tabular-nums text-charcoal sm:px-6">
                      ₦{p.amountNgn.toLocaleString()}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-xs capitalize text-charcoal-secondary sm:px-6">
                      {p.channel || 'Paystack'}
                    </td>
                    <td className="px-6 py-3.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                          p.status === 'success'
                            ? 'bg-emerald-950/55 text-emerald-300'
                            : p.status === 'pending'
                              ? 'bg-amber-950/55 text-amber-300'
                              : 'bg-rose-950/60 text-rose-300'
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-xs text-charcoal-secondary">
                      {new Date(p.verifiedAt || p.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
