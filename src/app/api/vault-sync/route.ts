import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/auth';
import { getDb, repairApprovedProfilesIntegrity } from '@/lib/db';
import { signPayload, verifySignedPayload } from '@/lib/security';
import {
  flushToSupabase,
  uploadToSupabaseMediaBucket,
} from '@/lib/supabase/persistence';

const MAX_INLINE_BLOB_BYTES = 3 * 1024 * 1024; // 3 MB per image/clip in signed recovery vault
const VAULT_TTL_MS = 180 * 24 * 3_600_000; // 180 days

interface SignedVaultPayload {
  scope: 'admin' | 'member';
  ownerId: string;
  exportedAt: string;
  users: Array<Record<string, unknown>>;
  approvedEmails: Array<Record<string, unknown>>;
  profiles: Array<Record<string, unknown>>;
  privateDetails: Array<Record<string, unknown>>;
  applications: Array<Record<string, unknown>>;
  changeRequests: Array<Record<string, unknown>>;
  photos: Array<Record<string, unknown>>;
  blobs: Array<{
    filename: string;
    content_type: string;
    media_type: string;
    size_bytes: number;
    base64: string;
    created_at: string;
  }>;
  exp: number;
}

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx.user || (!ctx.isAdmin && ctx.user.role !== 'member')) {
    return NextResponse.json({ error: 'Unauthorised.' }, { status: 401 });
  }

  const db = getDb();
  const isAdmin = ctx.isAdmin;
  const uid = ctx.user.id;

  const users = (
    isAdmin
      ? db.prepare(`SELECT * FROM users WHERE role = 'member'`).all()
      : db.prepare(`SELECT * FROM users WHERE id = ?`).all(uid)
  ) as Array<Record<string, unknown>>;

  const approvedEmails = (
    isAdmin
      ? db.prepare(`SELECT * FROM approved_emails`).all()
      : db
          .prepare(`SELECT * FROM approved_emails WHERE lower(trim(email)) = ?`)
          .all(ctx.user.email.toLowerCase().trim())
  ) as Array<Record<string, unknown>>;

  const profiles = (
    isAdmin
      ? db.prepare(`SELECT * FROM member_profiles`).all()
      : db.prepare(`SELECT * FROM member_profiles WHERE user_id = ?`).all(uid)
  ) as Array<Record<string, unknown>>;

  const privateDetails = (
    isAdmin
      ? db.prepare(`SELECT * FROM private_member_details`).all()
      : db.prepare(`SELECT * FROM private_member_details WHERE user_id = ?`).all(uid)
  ) as Array<Record<string, unknown>>;

  const applications = (
    isAdmin
      ? db.prepare(`SELECT * FROM profile_applications`).all()
      : db.prepare(`SELECT * FROM profile_applications WHERE user_id = ?`).all(uid)
  ) as Array<Record<string, unknown>>;

  const changeRequests = (
    isAdmin
      ? db.prepare(`SELECT * FROM profile_change_requests`).all()
      : db.prepare(`SELECT * FROM profile_change_requests WHERE user_id = ?`).all(uid)
  ) as Array<Record<string, unknown>>;

  const photos = (
    isAdmin
      ? db.prepare(`SELECT * FROM member_photos`).all()
      : db.prepare(`SELECT * FROM member_photos WHERE user_id = ?`).all(uid)
  ) as Array<Record<string, unknown>>;

  const neededFilenames = new Set<string>();
  for (const ph of photos) {
    const purl = String(ph.photo_url || '');
    if (purl.startsWith('/api/media/photo/')) {
      neededFilenames.add(purl.replace('/api/media/photo/', ''));
    }
    const poster = String(ph.poster_url || '');
    if (poster.startsWith('/api/media/photo/')) {
      neededFilenames.add(poster.replace('/api/media/photo/', ''));
    }
  }

  const blobs: SignedVaultPayload['blobs'] = [];
  const blobStmt = db.prepare(
    `SELECT filename, content_type, media_type, size_bytes, data, created_at
     FROM media_blobs
     WHERE filename = ? AND size_bytes <= ?
     LIMIT 1`
  );
  for (const fname of neededFilenames) {
    const row = blobStmt.get(fname, MAX_INLINE_BLOB_BYTES) as
      | {
          filename: string;
          content_type: string;
          media_type: string;
          size_bytes: number;
          data: Uint8Array | Buffer;
          created_at: string;
        }
      | undefined;
    if (row && row.data) {
      blobs.push({
        filename: row.filename,
        content_type: row.content_type,
        media_type: row.media_type,
        size_bytes: Number(row.size_bytes),
        base64: Buffer.from(row.data).toString('base64'),
        created_at: row.created_at,
      });
    }
  }

  const payload: SignedVaultPayload = {
    scope: isAdmin ? 'admin' : 'member',
    ownerId: uid,
    exportedAt: new Date().toISOString(),
    users,
    approvedEmails,
    profiles,
    privateDetails,
    applications,
    changeRequests,
    photos,
    blobs,
    exp: Date.now() + VAULT_TTL_MS,
  };

  const signedBundle = signPayload(payload as unknown as Record<string, unknown>);

  return NextResponse.json({
    ok: true,
    recordCount: profiles.length + approvedEmails.length,
    signedBundle,
  });
}

export async function POST(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx.user || (!ctx.isAdmin && ctx.user.role !== 'member')) {
    return NextResponse.json({ error: 'Unauthorised.' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as { signedBundle?: string };
    if (!body?.signedBundle || typeof body.signedBundle !== 'string') {
      return NextResponse.json({ ok: true, restoredRecords: 0 });
    }

    const verified = verifySignedPayload<SignedVaultPayload>(body.signedBundle);
    if (!verified || !Array.isArray(verified.profiles)) {
      return NextResponse.json({ error: 'Invalid vault signature.' }, { status: 400 });
    }

    // Member sessions can only restore their own signed member bundle
    if (!ctx.isAdmin && (verified.scope !== 'member' || verified.ownerId !== ctx.user.id)) {
      return NextResponse.json({ error: 'Forbidden vault scope.' }, { status: 403 });
    }

    const db = getDb();
    let restoredRecords = 0;

    const revokedEmails = new Set(
      (
        db
          .prepare(`SELECT LOWER(TRIM(email)) AS email FROM approved_emails WHERE status = 'revoked'`)
          .all() as Array<{ email: string }>
      ).map((r) => String(r.email || '').toLowerCase().trim())
    );
    const revokedUserIds = new Set<string>();
    for (const u of verified.users || []) {
      const em = String(u.email || '').toLowerCase().trim();
      if (revokedEmails.has(em)) {
        revokedUserIds.add(String(u.id));
      }
    }

    db.exec('BEGIN IMMEDIATE TRANSACTION;');
    try {
      for (const u of verified.users || []) {
        const uEmail = String(u.email || '').toLowerCase().trim();
        if (revokedEmails.has(uEmail)) continue;
        const exists = db.prepare(`SELECT id FROM users WHERE id = ? OR lower(trim(email)) = ? LIMIT 1`).get(
          String(u.id),
          uEmail
        );
        if (!exists) {
          db.prepare(
            `INSERT OR IGNORE INTO users (
               id, email, password_hash, full_name, role, gender, date_of_birth,
               preferred_location, email_verified, age_verified, age_verified_at,
               is_active, created_at, updated_at
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          ).run(
            String(u.id),
            String(u.email),
            String(u.password_hash),
            String(u.full_name),
            String(u.role || 'member'),
            u.gender ? String(u.gender) : 'Female',
            u.date_of_birth ? String(u.date_of_birth) : null,
            String(u.preferred_location || 'Uyo, Akwa Ibom'),
            Number(u.email_verified ?? 1),
            Number(u.age_verified ?? 1),
            u.age_verified_at ? String(u.age_verified_at) : null,
            Number(u.is_active ?? 1),
            String(u.created_at),
            String(u.updated_at)
          );
          restoredRecords += 1;
        }
      }

      for (const ae of verified.approvedEmails || []) {
        const exists = db
          .prepare(`SELECT id FROM approved_emails WHERE lower(trim(email)) = ? LIMIT 1`)
          .get(String(ae.email || '').toLowerCase().trim());
        if (!exists) {
          db.prepare(
            `INSERT OR IGNORE INTO approved_emails (
               id, email, notes, status, used_by_user_id, used_at, created_at
             ) VALUES (?, ?, ?, ?, ?, ?, ?)`
          ).run(
            String(ae.id),
            String(ae.email).toLowerCase().trim(),
            ae.notes ? String(ae.notes) : null,
            String(ae.status || 'awaiting_registration'),
            ae.used_by_user_id ? String(ae.used_by_user_id) : null,
            ae.used_at ? String(ae.used_at) : null,
            String(ae.created_at)
          );
          restoredRecords += 1;
        }
      }

      for (const p of verified.profiles || []) {
        if (revokedUserIds.has(String(p.user_id))) continue;
        const existingProf = db
          .prepare(`SELECT id, status, updated_at FROM member_profiles WHERE user_id = ? LIMIT 1`)
          .get(String(p.user_id)) as { id: string; status: string; updated_at: string } | undefined;

        if (!existingProf) {
          db.prepare(
            `INSERT OR IGNORE INTO member_profiles (
               id, user_id, nickname, age, general_location, state, lga,
               price_tag_ngn, short_time_price_ngn, overnight_price_ngn,
               availability_status, booked_hours, booked_at, booked_until,
               views_count, short_bio, about_me, interests_json, hobbies_json,
               personality, connection_preference, languages_json,
               primary_photo_url, is_verified, status, approved_at, created_at, updated_at
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          ).run(
            String(p.id),
            String(p.user_id),
            String(p.nickname || 'Rose'),
            Number(p.age || 21),
            String(p.general_location || 'Uyo, Akwa Ibom'),
            String(p.state || 'Akwa Ibom'),
            String(p.lga || 'Uyo'),
            Number(p.price_tag_ngn || 30000),
            Number(p.short_time_price_ngn || 30000),
            Number(p.overnight_price_ngn || 80000),
            String(p.availability_status || 'available'),
            p.booked_hours !== null && p.booked_hours !== undefined ? Number(p.booked_hours) : null,
            p.booked_at ? String(p.booked_at) : null,
            p.booked_until ? String(p.booked_until) : null,
            Number(p.views_count || 0),
            String(p.short_bio || ''),
            String(p.about_me || ''),
            String(p.interests_json || '[]'),
            String(p.hobbies_json || '[]'),
            String(p.personality || ''),
            String(p.connection_preference || ''),
            String(p.languages_json || '[]'),
            String(p.primary_photo_url || ''),
            Number(p.is_verified ?? 1),
            String(p.status || 'draft'),
            p.approved_at ? String(p.approved_at) : null,
            String(p.created_at),
            String(p.updated_at)
          );
          restoredRecords += 1;
        } else if (
          String(p.status) === 'approved' &&
          existingProf.status === 'draft' &&
          !existingProf.updated_at.localeCompare(String(p.updated_at || ''))
        ) {
          // Restore approved fields onto a freshly initialized blank draft after cold start
          db.prepare(
            `UPDATE member_profiles
             SET nickname = ?, age = ?, general_location = ?, state = ?, lga = ?,
                 price_tag_ngn = ?, short_time_price_ngn = ?, overnight_price_ngn = ?,
                 short_bio = ?, about_me = ?, interests_json = ?, hobbies_json = ?,
                 personality = ?, connection_preference = ?, languages_json = ?,
                 primary_photo_url = ?, is_verified = 1, status = 'approved',
                 approved_at = COALESCE(approved_at, ?), updated_at = ?
             WHERE id = ?`
          ).run(
            String(p.nickname || 'Rose'),
            Number(p.age || 21),
            String(p.general_location || 'Uyo, Akwa Ibom'),
            String(p.state || 'Akwa Ibom'),
            String(p.lga || 'Uyo'),
            Number(p.price_tag_ngn || 30000),
            Number(p.short_time_price_ngn || 30000),
            Number(p.overnight_price_ngn || 80000),
            String(p.short_bio || ''),
            String(p.about_me || ''),
            String(p.interests_json || '[]'),
            String(p.hobbies_json || '[]'),
            String(p.personality || ''),
            String(p.connection_preference || ''),
            String(p.languages_json || '[]'),
            String(p.primary_photo_url || ''),
            p.approved_at ? String(p.approved_at) : new Date().toISOString(),
            String(p.updated_at),
            existingProf.id
          );
          restoredRecords += 1;
        }
      }

      for (const pd of verified.privateDetails || []) {
        if (revokedUserIds.has(String(pd.user_id))) continue;
        const exists = db
          .prepare(`SELECT id, legal_first_name FROM private_member_details WHERE user_id = ? LIMIT 1`)
          .get(String(pd.user_id)) as { id: string; legal_first_name: string } | undefined;
        if (!exists) {
          db.prepare(
            `INSERT OR IGNORE INTO private_member_details (
               id, user_id, legal_first_name, legal_last_name, date_of_birth,
               residential_address, phone_number, emergency_contact_name,
               emergency_contact_phone, emergency_contact_relationship,
               id_document_type, id_document_storage_path,
               consent_accurate_info, consent_age_18, consent_profile_review,
               consent_display_photos, consent_display_public_info, consent_terms_privacy,
               consented_at, updated_at
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          ).run(
            String(pd.id),
            String(pd.user_id),
            String(pd.legal_first_name || ''),
            String(pd.legal_last_name || ''),
            String(pd.date_of_birth || ''),
            String(pd.residential_address || ''),
            String(pd.phone_number || ''),
            String(pd.emergency_contact_name || ''),
            String(pd.emergency_contact_phone || ''),
            String(pd.emergency_contact_relationship || ''),
            String(pd.id_document_type || ''),
            pd.id_document_storage_path ? String(pd.id_document_storage_path) : null,
            Number(pd.consent_accurate_info ?? 0),
            Number(pd.consent_age_18 ?? 0),
            Number(pd.consent_profile_review ?? 0),
            Number(pd.consent_display_photos ?? 0),
            Number(pd.consent_display_public_info ?? 0),
            Number(pd.consent_terms_privacy ?? 0),
            pd.consented_at ? String(pd.consented_at) : null,
            String(pd.updated_at)
          );
        }
      }

      for (const app of verified.applications || []) {
        if (revokedUserIds.has(String(app.user_id))) continue;
        const existingApp = db
          .prepare(`SELECT id, status FROM profile_applications WHERE user_id = ? LIMIT 1`)
          .get(String(app.user_id)) as { id: string; status: string } | undefined;
        if (!existingApp) {
          db.prepare(
            `INSERT OR IGNORE INTO profile_applications (
               id, user_id, profile_id, status, draft_json, admin_notes,
               correction_notes, submitted_at, reviewed_at, last_saved_at, created_at, updated_at
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          ).run(
            String(app.id),
            String(app.user_id),
            app.profile_id ? String(app.profile_id) : null,
            String(app.status || 'draft'),
            String(app.draft_json || '{}'),
            app.admin_notes ? String(app.admin_notes) : null,
            app.correction_notes ? String(app.correction_notes) : null,
            app.submitted_at ? String(app.submitted_at) : null,
            app.reviewed_at ? String(app.reviewed_at) : null,
            String(app.last_saved_at),
            String(app.created_at),
            String(app.updated_at)
          );
        } else if (String(app.status) === 'approved' && existingApp.status === 'draft') {
          db.prepare(
            `UPDATE profile_applications SET status = 'approved', reviewed_at = COALESCE(reviewed_at, ?) WHERE id = ?`
          ).run(app.reviewed_at ? String(app.reviewed_at) : new Date().toISOString(), existingApp.id);
        }
      }

      for (const cr of verified.changeRequests || []) {
        if (revokedUserIds.has(String(cr.user_id))) continue;
        const exists = db
          .prepare(`SELECT id FROM profile_change_requests WHERE user_id = ? LIMIT 1`)
          .get(String(cr.user_id));
        if (!exists) {
          db.prepare(
            `INSERT OR IGNORE INTO profile_change_requests (
               id, user_id, profile_id, changes_json, summary_text, status, admin_notes, submitted_at, reviewed_at, reviewed_by
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          ).run(
            String(cr.id),
            String(cr.user_id),
            String(cr.profile_id),
            String(cr.changes_json || '{}'),
            String(cr.summary_text || ''),
            String(cr.status || 'pending'),
            cr.admin_notes ? String(cr.admin_notes) : null,
            String(cr.submitted_at),
            cr.reviewed_at ? String(cr.reviewed_at) : null,
            cr.reviewed_by ? String(cr.reviewed_by) : null
          );
        }
      }

      for (const ph of verified.photos || []) {
        if (revokedUserIds.has(String(ph.user_id))) continue;
        const exists = db
          .prepare(`SELECT id FROM member_photos WHERE id = ? OR photo_url = ? LIMIT 1`)
          .get(String(ph.id), String(ph.photo_url));
        if (!exists) {
          const profRow = db
            .prepare(`SELECT id FROM member_profiles WHERE user_id = ? LIMIT 1`)
            .get(String(ph.user_id)) as { id: string } | undefined;
          if (profRow) {
            db.prepare(
              `INSERT OR IGNORE INTO member_photos (
                 id, user_id, profile_id, photo_url, poster_url, media_type, file_size_bytes,
                 is_primary, approval_status, display_order, created_at
               ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
            ).run(
              String(ph.id),
              String(ph.user_id),
              profRow.id,
              String(ph.photo_url),
              ph.poster_url ? String(ph.poster_url) : null,
              String(ph.media_type || 'image'),
              Number(ph.file_size_bytes || 0),
              Number(ph.is_primary || 0),
              String(ph.approval_status || 'pending'),
              Number(ph.display_order || 0),
              String(ph.created_at)
            );
            restoredRecords += 1;
          }
        }
      }

      for (const bl of verified.blobs || []) {
        const exists = db
          .prepare(`SELECT 1 FROM media_blobs WHERE filename = ? LIMIT 1`)
          .get(bl.filename);
        if (!exists && bl.base64) {
          const rawBuf = Buffer.from(bl.base64, 'base64');
          db.prepare(
            `INSERT OR IGNORE INTO media_blobs (filename, content_type, media_type, size_bytes, data, created_at)
             VALUES (?, ?, ?, ?, ?, ?)`
          ).run(
            bl.filename,
            bl.content_type,
            bl.media_type,
            rawBuf.byteLength,
            rawBuf,
            bl.created_at
          );
        }
      }

      repairApprovedProfilesIntegrity(db);
      db.exec('COMMIT;');
    } catch (txErr) {
      db.exec('ROLLBACK;');
      throw txErr;
    }

    // Upload any restored browser-vault blobs into Supabase Storage & Postgres permanently
    for (const bl of verified.blobs || []) {
      if (bl.base64) {
        const rawBuf = Buffer.from(bl.base64, 'base64');
        const folder = bl.media_type === 'document' ? 'private-docs' : 'photos';
        await uploadToSupabaseMediaBucket(
          `${folder}/${bl.filename}`,
          rawBuf,
          bl.content_type
        );
      }
    }

    if (restoredRecords > 0) {
      await flushToSupabase([
        'users',
        'approved_emails',
        'member_profiles',
        'private_member_details',
        'profile_applications',
        'profile_change_requests',
        'member_photos',
      ]);
    }

    return NextResponse.json({ ok: true, restoredRecords });
  } catch {
    return NextResponse.json({ ok: false, restoredRecords: 0 }, { status: 500 });
  }
}
