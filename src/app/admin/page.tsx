import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  BadgeCheck,
  Clock,
  CreditCard,
  Eye,
  Lock,
  MailPlus,
  ShieldAlert,
  Users,
} from '@/components/PremiumIcons';
import { getAuthContext } from '@/lib/auth';
import { getDb, getPlatformSettings, listApprovedPublicProfiles } from '@/lib/db';
import { AdminNav } from '@/components/AdminNav';

export const dynamic = 'force-dynamic';

export default async function AdminDashboardPage() {
  const ctx = await getAuthContext();
  if (!ctx.user || !ctx.isAdmin) {
    redirect('/admin/login');
  }

  const db = getDb();
  const settings = getPlatformSettings();
  const authorisedRoses = listApprovedPublicProfiles({
    includeAllAuthorisedForAdmin: true,
  });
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

      <div className="mx-auto max-w-6xl px-3.5 pb-24 pt-6 sm:px-6 sm:pb-12 sm:pt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-xs font-semibold uppercase tracking-widest text-burgundy-700">
              MY ROSE Operations Console
            </span>
            <h1 className="mt-1 text-xl font-bold leading-tight text-charcoal sm:text-3xl">
              Administrator Dashboard
            </h1>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link href="/admin/approved-emails" className="btn-burgundy whitespace-nowrap text-xs">
              <MailPlus className="h-3.5 w-3.5 shrink-0" />
              Authorise Member Email
            </Link>
            <Link href="/admin/payments" className="btn-outline-rose whitespace-nowrap text-xs">
              <CreditCard className="h-3.5 w-3.5 shrink-0" />
              Pass Price: ₦{settings.dailyMembershipPriceNgn.toLocaleString()}
            </Link>
          </div>
        </div>

        {/* Summary KPI Cards */}
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
              <span>Authorised Rose Profiles</span>
              <BadgeCheck className="h-4 w-4 text-emerald-300" />
            </div>
            <p className="mt-2 text-2xl sm:text-4xl font-bold tabular-nums text-charcoal">
              {authorisedRoses.length}
            </p>
            <p className="mt-1 text-xs text-charcoal-muted">
              {approvedProfiles} live • {awaitingEmails} awaiting first sign-in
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

        {/* Authorised Roses Roster (Admin Only) */}
        <div className="card-rose mt-8 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#F43F6E]/45 bg-[#260711] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.09em] text-[#FFE4EC]">
                <Lock className="h-3 w-3 text-[#FF85A2]" />
                Admin Eyes Only
              </div>
              <h2 className="mt-1.5 text-lg font-bold text-charcoal sm:text-2xl">
                All Authorised Roses ({authorisedRoses.length})
              </h2>
              <p className="text-xs text-charcoal-secondary">
                Open any authorised Rose&apos;s full profile and private identity dossier below.
              </p>
            </div>
            <Link
              href="/admin/profiles"
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-semibold text-burgundy-700 hover:underline"
            >
              Manage all Rose profiles <ArrowRight className="h-3.5 w-3.5 shrink-0" />
            </Link>
          </div>

          {authorisedRoses.length === 0 ? (
            <p className="mt-4 rounded-2xl bg-warmwhite-subtle p-5 text-sm text-charcoal-secondary">
              No authorised Roses yet. Authorise a candidate email to create her profile.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-white/10">
              {authorisedRoses.map((rose) => {
                const conf = rose.adminConfidential;
                const legalName = conf
                  ? `${conf.legalFirstName} ${conf.legalLastName}`.trim()
                  : '';
                return (
                  <div
                    key={rose.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <img
                        src={rose.primaryPhotoUrl || '/images/center-rose.webp?v=3'}
                        alt={rose.nickname}
                        className="h-12 w-12 shrink-0 rounded-full object-cover ring-2 ring-[#F43F6E]/40"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-sm font-bold text-charcoal">
                            {rose.nickname}, {rose.age}
                          </p>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                              rose.status === 'approved'
                                ? 'bg-emerald-950/70 text-emerald-300'
                                : rose.status === 'awaiting_registration'
                                  ? 'bg-sky-950/70 text-sky-200'
                                  : rose.status === 'rejected' || rose.status === 'suspended'
                                    ? 'bg-rose-950/70 text-rose-300'
                                    : 'bg-amber-950/70 text-amber-200'
                            }`}
                          >
                            {rose.status === 'awaiting_registration'
                              ? 'Awaiting Sign-In'
                              : rose.status.replace(/_/g, ' ')}
                          </span>
                        </div>
                        <p className="truncate text-xs text-charcoal-secondary">
                          {conf?.email || '—'}
                          {legalName ? ` • ${legalName}` : ''}
                          {conf?.phoneNumber ? ` • ${conf.phoneNumber}` : ''}
                        </p>
                      </div>
                    </div>

                    <Link
                      href={`/profiles/${rose.id}`}
                      className="btn-burgundy shrink-0 py-2 px-4 text-xs"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      View Profile &amp; Details
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Pending Review Queue */}
          <div className="card-rose min-w-0 p-5 sm:p-6 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-charcoal sm:text-2xl">
                Applications Awaiting Review
              </h2>
              <Link
                href="/admin/applications"
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-semibold text-burgundy-700 hover:underline"
              >
                All applications <ArrowRight className="h-3.5 w-3.5 shrink-0" />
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
                <div className="flex items-start justify-between gap-2">
                  <dt className="shrink-0 text-charcoal-muted">Admin Alert Email:</dt>
                  <dd className="min-w-0 break-all text-right font-mono text-charcoal">{settings.adminEmail}</dd>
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
