import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  BadgeCheck,
  Clock,
  CreditCard,
  MailPlus,
  ShieldAlert,
  Users,
} from '@/components/PremiumIcons';
import { getAuthContext } from '@/lib/auth';
import { getDb, getPlatformSettings } from '@/lib/db';
import { AdminNav } from '@/components/AdminNav';

export default async function AdminDashboardPage() {
  const ctx = await getAuthContext();
  if (!ctx.user || !ctx.isAdmin) {
    redirect('/admin/login');
  }

  const db = getDb();
  const settings = getPlatformSettings();
  const nowIso = new Date().toISOString();

  const val = (sql: string, ...p: Array<string | number>) =>
    Number((db.prepare(sql).get(...p) as { v: number } | undefined)?.v || 0);

  const pendingCount = val(
    `SELECT COUNT(*) AS v FROM profile_applications WHERE status = 'pending_review'`
  );
  const approvedProfiles = val(
    `SELECT COUNT(*) AS v FROM member_profiles WHERE status = 'approved'`
  );
  const activePasses = val(
    `SELECT COUNT(*) AS v FROM memberships WHERE status = 'active' AND expires_at > ?`,
    nowIso
  );
  const totalRevenue = val(
    `SELECT COALESCE(SUM(amount_ngn), 0) AS v FROM payments WHERE status = 'success'`
  );
  const awaitingEmails = val(
    `SELECT COUNT(*) AS v FROM approved_emails WHERE status = 'awaiting_registration'`
  );
  const openReports = val(`SELECT COUNT(*) AS v FROM reports WHERE status = 'open'`);

  const pendingApps = db
    .prepare(
      `SELECT pa.id, pa.submitted_at, u.email, mp.nickname, mp.general_location, mp.primary_photo_url
       FROM profile_applications pa
       JOIN users u ON u.id = pa.user_id
       LEFT JOIN member_profiles mp ON mp.id = pa.profile_id
       WHERE pa.status = 'pending_review'
       ORDER BY pa.submitted_at DESC LIMIT 5`
    )
    .all() as Array<Record<string, unknown>>;

  return (
    <div>
      <AdminNav />

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-widest text-burgundy-700">
              MY ROSE Operations Console
            </span>
            <h1 className="mt-1 text-3xl font-bold text-charcoal sm:text-2xl sm:text-4xl">
              Administrator Dashboard
            </h1>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link href="/admin/approved-emails" className="btn-burgundy text-xs">
              <MailPlus className="h-3.5 w-3.5" />
              Authorise Member Email
            </Link>
            <Link href="/admin/payments" className="btn-outline-rose text-xs">
              <CreditCard className="h-3.5 w-3.5" />
              Pass Price: ₦{settings.dailyMembershipPriceNgn.toLocaleString()}
            </Link>
          </div>
        </div>

        {/* Summary KPI Cards */}
        <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Link href="/admin/applications?status=pending_review" className="card-rose p-5 hover:border-burgundy-300">
            <div className="flex items-center justify-between text-xs font-semibold text-charcoal-secondary">
              <span>Pending Applications</span>
              <Clock className="h-4 w-4 text-amber-600" />
            </div>
            <p className="mt-2 text-2xl sm:text-4xl font-bold tabular-nums text-charcoal">
              {pendingCount}
            </p>
            <p className="mt-1 text-xs text-burgundy-700">Review applications →</p>
          </Link>

          <Link href="/admin/profiles" className="card-rose p-5 hover:border-burgundy-300">
            <div className="flex items-center justify-between text-xs font-semibold text-charcoal-secondary">
              <span>Approved Profiles</span>
              <BadgeCheck className="h-4 w-4 text-emerald-300" />
            </div>
            <p className="mt-2 text-2xl sm:text-4xl font-bold tabular-nums text-charcoal">
              {approvedProfiles}
            </p>
            <p className="mt-1 text-xs text-charcoal-muted">
              {awaitingEmails} pre-approved emails awaiting signup
            </p>
          </Link>

          <Link href="/admin/payments" className="card-rose p-5 hover:border-burgundy-300">
            <div className="flex items-center justify-between text-xs font-semibold text-charcoal-secondary">
              <span>Active 24h Memberships</span>
              <Users className="h-4 w-4 text-burgundy-700" />
            </div>
            <p className="mt-2 text-2xl sm:text-4xl font-bold tabular-nums text-charcoal">
              {activePasses}
            </p>
            <p className="mt-1 text-xs text-charcoal-muted">
              Status: {settings.membershipAvailable ? 'Available for purchase' : 'Paused'}
            </p>
          </Link>

          <Link href="/admin/analytics" className="card-rose p-5 hover:border-burgundy-300">
            <div className="flex items-center justify-between text-xs font-semibold text-charcoal-secondary">
              <span>Verified Revenue (NGN)</span>
              <CreditCard className="h-4 w-4 text-burgundy-700" />
            </div>
            <p className="mt-2 text-2xl sm:text-4xl font-bold tabular-nums text-charcoal">
              ₦{totalRevenue.toLocaleString()}
            </p>
            <p className="mt-1 text-xs text-burgundy-700">Open full analytics →</p>
          </Link>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-12">
          {/* Pending Review Queue */}
          <div className="card-rose p-6 lg:col-span-8">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold text-charcoal">
                Applications Awaiting Review
              </h2>
              <Link
                href="/admin/applications"
                className="inline-flex items-center gap-1 text-xs font-semibold text-burgundy-700 hover:underline"
              >
                All applications <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {pendingApps.length === 0 ? (
              <p className="mt-4 rounded-2xl bg-warmwhite-subtle p-5 text-sm text-charcoal-secondary">
                All submitted member applications have been reviewed.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-white/10">
                {pendingApps.map((app) => (
                  <div
                    key={String(app.id)}
                    className="flex flex-wrap items-center justify-between gap-4 py-4"
                  >
                    <div className="flex items-center gap-3.5">
                      {app.primary_photo_url ? (
                        <img
                          src={String(app.primary_photo_url)}
                          alt=""
                          className="h-12 w-12 rounded-xl object-cover"
                        />
                      ) : (
                        <div className="h-12 w-12 rounded-xl bg-warmwhite-subtle" />
                      )}
                      <div>
                        <p className="text-sm font-semibold text-charcoal">
                          {String(app.nickname || 'Applicant')} •{' '}
                          <span className="text-xs font-normal text-charcoal-secondary">
                            {String(app.general_location || 'Akwa Ibom')}
                          </span>
                        </p>
                        <p className="text-xs text-charcoal-muted">{String(app.email)}</p>
                      </div>
                    </div>

                    <Link
                      href={`/admin/applications?inspect=${encodeURIComponent(String(app.id))}`}
                      className="btn-burgundy py-2 text-xs"
                    >
                      Inspect &amp; Decide
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Moderation & Configuration Quick Panel */}
          <div className="space-y-6 lg:col-span-4">
            <div className="card-rose p-6">
              <div className="flex items-center gap-2 text-sm font-semibold text-charcoal">
                <ShieldAlert className="h-4 w-4 text-burgundy-700" />
                Safety &amp; Moderation Queue
              </div>
              <p className="mt-2 text-xs text-charcoal-secondary">
                {openReports === 0
                  ? 'Zero open customer safety reports.'
                  : `${openReports} open report(s) awaiting moderation review.`}
              </p>
              <Link href="/admin/profiles" className="btn-outline-rose mt-4 w-full text-xs">
                Manage Profiles &amp; Reports
              </Link>
            </div>

            <div className="card-rose p-6">
              <div className="flex items-center gap-2 text-sm font-semibold text-charcoal">
                <AlertCircle className="h-4 w-4 text-burgundy-700" />
                System Settings Summary
              </div>
              <dl className="mt-3 space-y-2 text-xs">
                <div className="flex justify-between">
                  <dt className="text-charcoal-muted">Daily Pass Price:</dt>
                  <dd className="font-semibold tabular-nums text-charcoal">
                    ₦{settings.dailyMembershipPriceNgn.toLocaleString()}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-charcoal-muted">Pass Duration:</dt>
                  <dd className="font-semibold tabular-nums text-charcoal">
                    {settings.membershipDurationHours} hours
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-charcoal-muted">Admin Alert Email:</dt>
                  <dd className="font-mono text-charcoal">{settings.adminEmail}</dd>
                </div>
              </dl>
              <Link href="/admin/payments" className="btn-outline-rose mt-4 w-full text-xs">
                Configure Price &amp; Admin Email
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
