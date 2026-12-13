import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/auth';
import { getDb, recordAuditLog } from '@/lib/db';
import { sanitizeText } from '@/lib/security';
import { flushToSupabase } from '@/lib/supabase/persistence';

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx.user || !ctx.isAdmin) {
    return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 });
  }

  const db = getDb();
  const reports = db
    .prepare(
      `SELECT
         r.*,
         rep.email AS reporter_email,
         mp.nickname AS reported_nickname,
         mp.general_location AS reported_location,
         mp.status AS reported_profile_status
       FROM reports r
       LEFT JOIN users rep ON rep.id = r.reporter_user_id
       LEFT JOIN member_profiles mp ON mp.id = r.reported_profile_id
       ORDER BY CASE WHEN r.status = 'open' THEN 0 ELSE 1 END ASC, r.created_at DESC`
    )
    .all();

  return NextResponse.json({ reports });
}

export async function PATCH(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx.user || !ctx.isAdmin) {
    return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 });
  }

  const body = (await req.json()) as {
    reportId?: string;
    status?: 'under_review' | 'resolved' | 'dismissed';
    resolutionNotes?: string;
  };

  if (!body.reportId || !body.status) {
    return NextResponse.json({ error: 'reportId and status are required.' }, { status: 400 });
  }

  const db = getDb();
  const nowIso = new Date().toISOString();
  db.prepare(
    `UPDATE reports
     SET status = ?,
         resolution_notes = ?,
         resolved_by = ?,
         resolved_at = ?
     WHERE id = ?`
  ).run(
    body.status,
    sanitizeText(body.resolutionNotes, 600),
    ctx.user.id,
    nowIso,
    body.reportId
  );

  recordAuditLog(ctx.user.id, 'resolve_report', 'reports', body.reportId, {
    status: body.status,
  });

  await flushToSupabase(['reports', 'audit_logs']);

  return NextResponse.json({ ok: true });
}
