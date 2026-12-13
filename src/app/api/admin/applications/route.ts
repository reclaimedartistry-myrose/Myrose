import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/auth';
import { getDb, repairApprovedProfilesIntegrity } from '@/lib/db';

export async function GET(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx.user || !ctx.isAdmin) {
    return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 });
  }

  const scope = req.nextUrl.searchParams.get('scope') || 'queue';
  const statusFilter = req.nextUrl.searchParams.get('status') || 'queue';
  const db = getDb();
  repairApprovedProfilesIntegrity(db);

  const apps = db
    .prepare(
      `SELECT
         pa.id AS application_id,
         u.id AS user_id,
         COALESCE(mp.id, pa.profile_id) AS profile_id,
         COALESCE(pa.status, mp.status) AS application_status,
         pa.admin_notes,
         pa.correction_notes,
         pa.submitted_at,
         pa.reviewed_at,
         pa.last_saved_at,
         u.email,
         u.full_name,
         u.is_active,
         u.created_at AS registered_at,
         ae.status AS authorised_status,
         ae.notes AS invite_notes,
         mp.nickname,
         mp.age,
         mp.general_location,
         mp.state,
         mp.lga,
         mp.short_time_price_ngn,
         mp.overnight_price_ngn,
         mp.short_bio,
         mp.about_me,
         mp.primary_photo_url,
         mp.status AS profile_status,
         mp.approved_at,
         pmd.legal_first_name,
         pmd.legal_last_name,
         pmd.date_of_birth,
         pmd.phone_number,
         pmd.residential_address,
         pmd.emergency_contact_name,
         pmd.emergency_contact_phone,
         pmd.emergency_contact_relationship,
         pmd.id_document_type,
         pmd.id_document_storage_path,
         pmd.consented_at,
         pcr.id AS change_request_id,
         pcr.status AS change_request_status,
         pcr.summary_text AS change_request_summary,
         pcr.changes_json AS change_request_json,
         pcr.submitted_at AS change_request_submitted_at,
         (SELECT COUNT(*) FROM member_photos ph WHERE ph.user_id = u.id) AS photo_count,
         (SELECT COUNT(*) FROM member_photos ph WHERE ph.user_id = u.id AND ph.approval_status = 'pending') AS pending_photo_count
       FROM users u
       LEFT JOIN member_profiles mp ON mp.user_id = u.id
       LEFT JOIN profile_applications pa ON pa.user_id = u.id
       LEFT JOIN private_member_details pmd ON pmd.user_id = u.id
       LEFT JOIN approved_emails ae ON LOWER(TRIM(ae.email)) = LOWER(TRIM(u.email))
       LEFT JOIN profile_change_requests pcr ON pcr.user_id = u.id AND pcr.status = 'pending'
       WHERE u.role = 'member'
         AND (pa.id IS NOT NULL OR mp.id IS NOT NULL)
         AND COALESCE(ae.status, 'registered') != 'revoked'
       ORDER BY
         CASE WHEN pcr.status = 'pending' THEN 0
              WHEN pa.status = 'pending_review' THEN 1
              WHEN pa.status = 'corrections_requested' THEN 2
              WHEN mp.status = 'approved' THEN 3
              WHEN pa.status = 'draft' THEN 4
              WHEN pa.status = 'awaiting_registration' THEN 5
              ELSE 6 END ASC,
         COALESCE(pa.updated_at, mp.updated_at) DESC`
    )
    .all() as Array<Record<string, unknown>>;

  const awaitingInvites = db
    .prepare(
      `SELECT
         ae.id,
         ae.email,
         ae.notes,
         ae.created_at,
         mp.id AS profile_id,
         mp.nickname
       FROM approved_emails ae
       LEFT JOIN users u ON (u.id = ae.used_by_user_id OR LOWER(TRIM(u.email)) = LOWER(TRIM(ae.email)))
       LEFT JOIN member_profiles mp ON mp.user_id = u.id
       WHERE ae.status = 'awaiting_registration'
       ORDER BY ae.created_at DESC`
    )
    .all();

  let filtered = apps;

  if (scope === 'profiles') {
    filtered = apps.map((a) => {
      const pendingPhotos =
        Number(a.pending_photo_count || 0) > 0 || String(a.change_request_status || '') === 'pending'
          ? db
              .prepare(
                `SELECT id, photo_url, poster_url, media_type, approval_status
                 FROM member_photos
                 WHERE user_id = ? AND approval_status = 'pending'
                 ORDER BY created_at ASC`
              )
              .all(String(a.user_id))
          : [];
      const allPhotos = db
        .prepare(
          `SELECT id, photo_url, poster_url, media_type, approval_status
           FROM member_photos
           WHERE user_id = ?
           ORDER BY is_primary DESC, display_order ASC`
        )
        .all(String(a.user_id));
      const { id_document_storage_path, ...safeRest } = a;
      return {
        ...safeRest,
        has_id_document: Boolean(id_document_storage_path),
        pending_photos: pendingPhotos,
        all_photos: allPhotos,
      };
    });
  } else {
    const unapprovedApps = apps.filter(
      (a) =>
        String(a.application_status) !== 'approved' &&
        String(a.profile_status) !== 'approved' &&
        String(a.profile_status) !== 'suspended'
    );

    if (statusFilter === 'queue') {
      filtered = unapprovedApps.filter((a) =>
        ['pending_review', 'corrections_requested', 'draft', 'awaiting_registration'].includes(
          String(a.application_status)
        )
      );
    } else if (statusFilter === 'all') {
      filtered = unapprovedApps;
    } else {
      filtered = unapprovedApps.filter(
        (a) =>
          String(a.application_status) === statusFilter ||
          String(a.profile_status) === statusFilter
      );
    }
  }

  const pendingProfileChangesCount = apps.filter(
    (a) =>
      String(a.profile_status) === 'approved' &&
      (String(a.change_request_status) === 'pending' || Number(a.pending_photo_count || 0) > 0)
  ).length;

  return NextResponse.json({
    applications: filtered,
    awaitingRegistration: awaitingInvites,
    pendingProfileChangesCount,
  });
}
