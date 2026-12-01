import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/auth';
import { getDb } from '@/lib/db';

export async function GET(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx.user || !ctx.isAdmin) {
    return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 });
  }

  const scope = req.nextUrl.searchParams.get('scope') || 'queue';
  const statusFilter = req.nextUrl.searchParams.get('status') || 'queue';
  const db = getDb();

  const apps = db
    .prepare(
      `SELECT
         pa.id AS application_id,
         pa.user_id,
         pa.profile_id,
         pa.status AS application_status,
         pa.admin_notes,
         pa.correction_notes,
         pa.submitted_at,
         pa.reviewed_at,
         pa.last_saved_at,
         u.email,
         u.full_name,
         u.is_active,
         u.created_at AS registered_at,
         mp.nickname,
         mp.age,
         mp.general_location,
         mp.state,
         mp.lga,
         mp.short_bio,
         mp.primary_photo_url,
         mp.status AS profile_status,
         pmd.legal_first_name,
         pmd.legal_last_name,
         pmd.phone_number,
         (SELECT COUNT(*) FROM member_photos ph WHERE ph.user_id = pa.user_id) AS photo_count
       FROM profile_applications pa
       JOIN users u ON u.id = pa.user_id
       LEFT JOIN member_profiles mp ON mp.id = pa.profile_id
       LEFT JOIN private_member_details pmd ON pmd.user_id = pa.user_id
       ORDER BY
         CASE WHEN pa.status = 'pending_review' THEN 0
              WHEN pa.status = 'corrections_requested' THEN 1
              WHEN pa.status = 'draft' THEN 2
              ELSE 3 END ASC,
         pa.updated_at DESC`
    )
    .all() as Array<Record<string, unknown>>;

  const awaitingInvites = db
    .prepare(
      `SELECT id, email, notes, created_at
       FROM approved_emails
       WHERE status = 'awaiting_registration'
       ORDER BY created_at DESC`
    )
    .all();

  let filtered = apps;

  if (scope === 'profiles') {
    // Published & suspended profiles live exclusively in Profile Management (/admin/profiles)
    filtered = apps.filter((a) =>
      ['approved', 'suspended'].includes(String(a.profile_status))
    );
  } else {
    // Application Approval Queue: once an account is approved (or suspended post-approval),
    // it MUST NEVER appear for approval again!
    const unapprovedApps = apps.filter(
      (a) =>
        String(a.application_status) !== 'approved' &&
        String(a.profile_status) !== 'approved' &&
        String(a.profile_status) !== 'suspended'
    );

    if (statusFilter === 'queue' || statusFilter === 'all') {
      filtered = unapprovedApps.filter((a) =>
        ['pending_review', 'corrections_requested', 'draft'].includes(
          String(a.application_status)
        )
      );
    } else {
      filtered = unapprovedApps.filter(
        (a) =>
          String(a.application_status) === statusFilter ||
          String(a.profile_status) === statusFilter
      );
    }
  }

  return NextResponse.json({
    applications: filtered,
    awaitingRegistration: awaitingInvites,
  });
}
