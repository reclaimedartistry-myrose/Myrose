import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Edit3,
  FileText,
  XCircle,
} from '@/components/PremiumIcons';
import { getAuthContext } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { TalkToAgentFab } from '@/components/TalkToAgentFab';

export default async function MemberApplicationStatusPage() {
  const ctx = await getAuthContext();
  if (!ctx.user) {
    redirect('/login?next=/member/status');
  }
  if (ctx.user.role !== 'member') {
    redirect('/account');
  }

  const db = getDb();
  const appRow = db
    .prepare(`SELECT * FROM profile_applications WHERE user_id = ? LIMIT 1`)
    .get(ctx.user.id) as Record<string, unknown> | undefined;

  const notifications = db
    .prepare(
      `SELECT id, subject, body_text, created_at
       FROM notifications
       WHERE user_id = ? OR recipient_email = ?
       ORDER BY created_at DESC LIMIT 10`
    )
    .all(ctx.user.id, ctx.user.email) as Array<Record<string, unknown>>;

  const status = String(appRow?.status || 'draft');

  const statusMeta: Record<
    string,
    { title: string; desc: string; badgeClass: string; icon: React.ReactNode }
  > = {
    draft: {
      title: 'Application in Draft',
      desc: 'Your progress is saved. Complete all four sections and submit whenever you are ready.',
      badgeClass: 'bg-warmwhite-subtle text-charcoal',
      icon: <FileText className="h-7 w-7 text-burgundy-700" />,
    },
    pending_review: {
      title: 'Pending Administrator Review',
      desc: 'Your application has been submitted successfully. Our team will review your information and notify you once a decision has been made.',
      badgeClass: 'bg-amber-950/55 text-amber-200',
      icon: <Clock className="h-7 w-7 text-amber-600" />,
    },
    corrections_requested: {
      title: 'Corrections Requested',
      desc: 'Our review team has left feedback below. Please update your application and resubmit.',
      badgeClass: 'bg-amber-100 text-amber-100',
      icon: <AlertTriangle className="h-7 w-7 text-amber-300" />,
    },
    approved: {
      title: 'Approved & Published',
      desc: 'Congratulations! Your profile is verified and visible to active daily membership holders.',
      badgeClass: 'bg-emerald-950/55 text-emerald-200',
      icon: <CheckCircle2 className="h-7 w-7 text-emerald-300" />,
    },
    rejected: {
      title: 'Application Not Approved',
      desc: 'Following review, your application was declined. Contact the administrator for inquiries.',
      badgeClass: 'bg-rose-950/60 text-rose-200',
      icon: <XCircle className="h-7 w-7 text-rose-300" />,
    },
    suspended: {
      title: 'Profile Suspended',
      desc: 'Your public profile is currently paused from discovery. Contact support for assistance.',
      badgeClass: 'bg-rose-950/60 text-rose-200',
      icon: <AlertTriangle className="h-7 w-7 text-rose-300" />,
    },
  };

  const current = statusMeta[status] || statusMeta.draft;

  return (
    <div className="mx-auto max-w-3xl px-3.5 pb-28 pt-6 sm:px-6 sm:pt-10">
      <span className="text-xs font-semibold uppercase tracking-widest text-burgundy-700">
        Member Application Tracker
      </span>
      <h1 className="mt-1 text-xl font-bold leading-tight text-charcoal sm:text-3xl">
        Application Status
      </h1>

      <div className="card-rose mt-6 p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-3.5 sm:gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-warmwhite-subtle sm:h-14 sm:w-14">
              {current.icon}
            </div>
            <div className="min-w-0">
              <span
                className={`inline-block rounded-full px-3 py-0.5 text-xs font-semibold uppercase ${current.badgeClass}`}
              >
                {status.replace('_', ' ')}
              </span>
              <h2 className="mt-2 text-lg font-bold text-charcoal sm:text-2xl">
                {current.title}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-charcoal-secondary sm:text-sm">
                {current.desc}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link href="/member/application" className="btn-burgundy whitespace-nowrap text-xs">
              <Edit3 className="h-3.5 w-3.5 shrink-0" />
              {status === 'draft' || status === 'corrections_requested'
                ? 'Continue Application'
                : 'Update Profile'}
            </Link>
            <Link href="/member/dashboard" className="btn-outline-rose whitespace-nowrap text-xs">
              Member Dashboard
            </Link>
          </div>
        </div>

        {Boolean(appRow?.correction_notes) && (
          <div className="mt-5 rounded-2xl border border-amber-400/30 bg-amber-950/55 p-4 text-xs text-amber-100">
            <strong>Reviewer Correction Notes:</strong> {String(appRow?.correction_notes)}
          </div>
        )}

        <div className="mt-6 grid grid-cols-1 gap-3 border-t border-white/14 pt-5 text-xs text-charcoal-secondary sm:grid-cols-3">
          <div>
            <span className="block text-charcoal-muted">Last Saved</span>
            <strong className="text-charcoal">
              {appRow?.last_saved_at
                ? new Date(String(appRow.last_saved_at)).toLocaleString()
                : '—'}
            </strong>
          </div>
          <div>
            <span className="block text-charcoal-muted">Submitted At</span>
            <strong className="text-charcoal">
              {appRow?.submitted_at
                ? new Date(String(appRow.submitted_at)).toLocaleString()
                : 'Not yet submitted'}
            </strong>
          </div>
          <div>
            <span className="block text-charcoal-muted">Reviewed At</span>
            <strong className="text-charcoal">
              {appRow?.reviewed_at
                ? new Date(String(appRow.reviewed_at)).toLocaleString()
                : 'Awaiting review'}
            </strong>
          </div>
        </div>
      </div>

      {/* Recent Member Notifications */}
      <div className="card-rose mt-8 p-6">
        <h2 className="text-xl font-bold text-charcoal">Application Notifications</h2>
        {notifications.length === 0 ? (
          <p className="mt-2 text-xs text-charcoal-secondary">No notifications yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-white/10">
            {notifications.map((n) => (
              <li key={String(n.id)} className="py-3.5">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-sm font-semibold text-charcoal">{String(n.subject)}</p>
                  <span className="text-[11px] text-charcoal-muted">
                    {new Date(String(n.created_at)).toLocaleDateString()}
                  </span>
                </div>
                <p className="mt-1 whitespace-pre-line text-xs text-charcoal-secondary">
                  {String(n.body_text)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
      <TalkToAgentFab memberNickname={String(appRow?.nickname || ctx.user.fullName)} />
    </div>
  );
}
