import { NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/auth';
import { getDb } from '@/lib/db';

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx.user || !ctx.isAdmin) {
    return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 });
  }

  const db = getDb();
  const now = new Date();
  const nowIso = now.toISOString();
  const last24hIso = new Date(now.getTime() - 24 * 3_600_000).toISOString();

  // Refresh expired memberships
  db.prepare(
    `UPDATE memberships SET status = 'expired' WHERE status = 'active' AND expires_at <= ?`
  ).run(nowIso);

  const count = (sql: string, ...params: Array<string | number>): number => {
    const r = db.prepare(sql).get(...params) as { val: number | null } | undefined;
    return Number(r?.val || 0);
  };

  const totalCustomers = count(`SELECT COUNT(*) AS val FROM users WHERE role = 'customer'`);
  const totalFemaleMembers = count(`SELECT COUNT(*) AS val FROM users WHERE role = 'member'`);
  const totalApprovedProfiles = count(
    `SELECT COUNT(*) AS val FROM member_profiles WHERE status = 'approved'`
  );
  const pendingApplications = count(
    `SELECT COUNT(*) AS val FROM profile_applications WHERE status = 'pending_review'`
  );
  const rejectedApplications = count(
    `SELECT COUNT(*) AS val FROM profile_applications WHERE status = 'rejected'`
  );
  const suspendedProfiles = count(
    `SELECT COUNT(*) AS val FROM member_profiles WHERE status = 'suspended'`
  );
  const awaitingRegistrations = count(
    `SELECT COUNT(*) AS val FROM approved_emails WHERE status = 'awaiting_registration'`
  );
  const activeMemberships = count(
    `SELECT COUNT(*) AS val FROM memberships WHERE status = 'active' AND expires_at > ?`,
    nowIso
  );
  const expiredMemberships = count(
    `SELECT COUNT(*) AS val FROM memberships WHERE status = 'expired' OR expires_at <= ?`,
    nowIso
  );
  const totalPaymentTransactions = count(
    `SELECT COUNT(*) AS val FROM payments WHERE status = 'success'`
  );
  const totalRevenueNgn = count(
    `SELECT COALESCE(SUM(amount_ngn), 0) AS val FROM payments WHERE status = 'success'`
  );
  const dailyRevenueNgn = count(
    `SELECT COALESCE(SUM(amount_ngn), 0) AS val FROM payments WHERE status = 'success' AND verified_at >= ?`,
    last24hIso
  );
  const openReports = count(`SELECT COUNT(*) AS val FROM reports WHERE status = 'open'`);

  const recentRegistrations = db
    .prepare(
      `SELECT id, email, full_name, role, preferred_location, email_verified, created_at
       FROM users
       WHERE role IN ('customer', 'member')
       ORDER BY created_at DESC
       LIMIT 10`
    )
    .all();

  const recentPayments = db
    .prepare(
      `SELECT p.id, p.reference, p.amount_ngn, p.channel, p.status, p.verified_at, p.created_at,
              u.full_name AS user_name, u.email AS user_email
       FROM payments p
       JOIN users u ON u.id = p.user_id
       ORDER BY p.created_at DESC
       LIMIT 10`
    )
    .all();

  // Build 14-day trend series for Revenue & Membership Purchases charts
  const trendDays: Array<{
    date: string;
    label: string;
    purchases: number;
    revenueNgn: number;
  }> = [];

  for (let i = 13; i >= 0; i--) {
    const dayStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i, 0, 0, 0)
    );
    const dayEnd = new Date(dayStart.getTime() + 86_400_000);
    const ymd = dayStart.toISOString().slice(0, 10);
    const label = dayStart.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      timeZone: 'UTC',
    });

    const row = db
      .prepare(
        `SELECT COUNT(*) AS purchases, COALESCE(SUM(amount_ngn), 0) AS rev
         FROM payments
         WHERE status = 'success'
           AND COALESCE(verified_at, created_at) >= ?
           AND COALESCE(verified_at, created_at) < ?`
      )
      .get(dayStart.toISOString(), dayEnd.toISOString()) as {
      purchases: number;
      rev: number;
    };

    trendDays.push({
      date: ymd,
      label,
      purchases: Number(row.purchases || 0),
      revenueNgn: Number(row.rev || 0),
    });
  }

  const auditLogs = db
    .prepare(
      `SELECT al.id, al.action, al.target_type, al.target_id, al.details_json, al.created_at,
              u.email AS admin_email
       FROM audit_logs al
       LEFT JOIN users u ON u.id = al.admin_user_id
       ORDER BY al.created_at DESC
       LIMIT 25`
    )
    .all();

  const recentNotifications = db
    .prepare(
      `SELECT id, recipient_email, event_type, subject, delivery_status, created_at
       FROM notifications
       ORDER BY created_at DESC
       LIMIT 15`
    )
    .all();

  return NextResponse.json({
    metrics: {
      totalCustomers,
      totalFemaleMembers,
      totalApprovedProfiles,
      pendingApplications,
      rejectedApplications,
      suspendedProfiles,
      awaitingRegistrations,
      activeMemberships,
      expiredMemberships,
      totalPaymentTransactions,
      totalRevenueNgn,
      dailyRevenueNgn,
      openReports,
    },
    trendDays,
    recentRegistrations,
    recentPayments,
    auditLogs,
    recentNotifications,
  });
}
