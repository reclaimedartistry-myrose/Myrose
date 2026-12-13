import 'server-only';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { getDb, isConfiguredAdminEmail, recordAuditLog } from '@/lib/db';
import {
  deleteFromSupabase,
  deleteFromSupabaseMediaBucket,
  flushToSupabase,
} from '@/lib/supabase/persistence';

function tryRemoveLocalFiles(filenames: string[], subdir: 'uploads/photos' | 'private-docs') {
  if (filenames.length === 0) return;
  for (const fname of filenames) {
    const safe = path.basename(fname);
    if (!safe) continue;
    const candidates = [
      path.join(/*turbopackIgnore: true*/ process.cwd(), 'data', subdir, safe),
      path.join(/*turbopackIgnore: true*/ '/tmp', 'myrose-data', subdir, safe),
    ];
    for (const full of candidates) {
      try {
        if (fs.existsSync(/*turbopackIgnore: true*/ full)) {
          fs.unlinkSync(/*turbopackIgnore: true*/ full);
        }
      } catch {
        // Non-fatal cleanup
      }
    }
  }
}

export async function deleteAndRevokeRoseMember(params: {
  targetIdOrEmail: string;
  adminUserId: string;
  reason?: string | null;
}): Promise<{
  ok: true;
  email: string;
  nickname: string;
  deletedUserId: string | null;
  deletedProfileId: string | null;
  approvedEmailId: string;
}> {
  const key = (params.targetIdOrEmail || '').trim();
  if (!key) {
    throw new Error('Target member identifier is required.');
  }

  const db = getDb();
  const nowIso = new Date().toISOString();
  const normalizedKey = key.toLowerCase();

  // Resolve via approved_emails, profile_applications, member_profiles, or users
  const approvedMatch = db
    .prepare(
      `SELECT id, email, used_by_user_id
       FROM approved_emails
       WHERE id = ? OR LOWER(TRIM(email)) = ?
       LIMIT 1`
    )
    .get(key, normalizedKey) as
    | { id: string; email: string; used_by_user_id: string | null }
    | undefined;

  const userOrProfileMatch = db
    .prepare(
      `SELECT
         u.id AS user_id,
         u.email AS email,
         u.role AS role,
         u.full_name AS full_name,
         mp.id AS profile_id,
         mp.nickname AS nickname,
         pa.id AS app_id
       FROM users u
       LEFT JOIN member_profiles mp ON mp.user_id = u.id
       LEFT JOIN profile_applications pa ON pa.user_id = u.id
       WHERE u.id = ?
          OR LOWER(TRIM(u.email)) = ?
          OR mp.id = ?
          OR pa.id = ?
          OR u.id = ?
       LIMIT 1`
    )
    .get(
      key,
      approvedMatch ? approvedMatch.email.toLowerCase().trim() : normalizedKey,
      key,
      key,
      approvedMatch?.used_by_user_id || '__none__'
    ) as
    | {
        user_id: string;
        email: string;
        role: string;
        full_name: string;
        profile_id: string | null;
        nickname: string | null;
        app_id: string | null;
      }
    | undefined;

  if (!approvedMatch && !userOrProfileMatch) {
    throw new Error('Member record not found.');
  }

  const resolvedEmail = (
    userOrProfileMatch?.email ||
    approvedMatch?.email ||
    ''
  )
    .toLowerCase()
    .trim();

  if (
    isConfiguredAdminEmail(resolvedEmail) ||
    userOrProfileMatch?.role === 'admin'
  ) {
    throw new Error('Administrator accounts cannot be deleted or revoked.');
  }

  const userId = userOrProfileMatch?.user_id || null;
  const profileId = userOrProfileMatch?.profile_id || null;
  const nickname =
    userOrProfileMatch?.nickname ||
    userOrProfileMatch?.full_name ||
    resolvedEmail.split('@')[0] ||
    'Member';

  const photoFilenames = new Set<string>();
  const docFilenames = new Set<string>();

  let photoIds: string[] = [];
  let changeReqIds: string[] = [];
  let appIds: string[] = [];
  let privateDetailIds: string[] = [];
  let bookingIds: string[] = [];
  let reportIds: string[] = [];
  let blockIds: string[] = [];
  let supportMsgIds: string[] = [];

  if (userId) {
    const photos = db
      .prepare(
        `SELECT id, photo_url, poster_url FROM member_photos WHERE user_id = ?`
      )
      .all(userId) as Array<{
      id: string;
      photo_url: string;
      poster_url?: string | null;
    }>;

    photoIds = photos.map((p) => String(p.id));
    for (const p of photos) {
      const purl = String(p.photo_url || '');
      if (purl.startsWith('/api/media/photo/')) {
        photoFilenames.add(path.basename(purl.replace('/api/media/photo/', '')));
      }
      const poster = String(p.poster_url || '');
      if (poster.startsWith('/api/media/photo/')) {
        photoFilenames.add(
          path.basename(poster.replace('/api/media/photo/', ''))
        );
      }
    }

    const pmd = db
      .prepare(
        `SELECT id, id_document_storage_path FROM private_member_details WHERE user_id = ?`
      )
      .all(userId) as Array<{
      id: string;
      id_document_storage_path: string | null;
    }>;
    privateDetailIds = pmd.map((r) => String(r.id));
    for (const r of pmd) {
      if (
        r.id_document_storage_path &&
        r.id_document_storage_path !== 'verified-on-file'
      ) {
        docFilenames.add(path.basename(r.id_document_storage_path));
      }
    }

    changeReqIds = (
      db
        .prepare(`SELECT id FROM profile_change_requests WHERE user_id = ?`)
        .all(userId) as Array<{ id: string }>
    ).map((r) => String(r.id));

    appIds = (
      db
        .prepare(`SELECT id FROM profile_applications WHERE user_id = ?`)
        .all(userId) as Array<{ id: string }>
    ).map((r) => String(r.id));

    bookingIds = (
      db
        .prepare(
          `SELECT id FROM rose_bookings WHERE member_user_id = ? OR profile_id = ?`
        )
        .all(userId, profileId || '__none__') as Array<{ id: string }>
    ).map((r) => String(r.id));

    if (profileId) {
      reportIds = (
        db
          .prepare(`SELECT id FROM reports WHERE reported_profile_id = ?`)
          .all(profileId) as Array<{ id: string }>
      ).map((r) => String(r.id));

      blockIds = (
        db
          .prepare(
            `SELECT id FROM user_blocks WHERE blocked_profile_id = ? OR blocker_user_id = ?`
          )
          .all(profileId, userId) as Array<{ id: string }>
      ).map((r) => String(r.id));
    }

    supportMsgIds = (
      db
        .prepare(`SELECT id FROM agent_support_messages WHERE user_id = ?`)
        .all(userId) as Array<{ id: string }>
    ).map((r) => String(r.id));
  }

  let approvedEmailId = approvedMatch?.id || '';
  const existingApprovedByEmail = db
    .prepare(`SELECT id FROM approved_emails WHERE LOWER(TRIM(email)) = ? LIMIT 1`)
    .get(resolvedEmail) as { id: string } | undefined;
  if (existingApprovedByEmail) {
    approvedEmailId = existingApprovedByEmail.id;
  }

  db.exec('BEGIN IMMEDIATE TRANSACTION;');
  try {
    if (approvedEmailId) {
      db.prepare(
        `UPDATE approved_emails
         SET status = 'revoked',
             used_by_user_id = NULL,
             used_at = NULL,
             notes = CASE
               WHEN ? IS NOT NULL AND TRIM(?) != '' THEN ?
               ELSE notes
             END
         WHERE id = ?`
      ).run(
        params.reason || null,
        params.reason || '',
        params.reason || null,
        approvedEmailId
      );
    } else if (resolvedEmail) {
      approvedEmailId = crypto.randomUUID();
      db.prepare(
        `INSERT INTO approved_emails (id, email, notes, status, added_by, used_by_user_id, used_at, created_at)
         VALUES (?, ?, ?, 'revoked', ?, NULL, NULL, ?)`
      ).run(
        approvedEmailId,
        resolvedEmail,
        params.reason || 'Application rejected and access revoked',
        params.adminUserId,
        nowIso
      );
    }

    if (resolvedEmail) {
      db.prepare(
        `DELETE FROM verification_codes WHERE LOWER(TRIM(email)) = ?`
      ).run(resolvedEmail);
    }

    if (userId) {
      db.prepare(`DELETE FROM member_photos WHERE user_id = ?`).run(userId);
      db.prepare(`DELETE FROM profile_change_requests WHERE user_id = ?`).run(
        userId
      );
      db.prepare(`DELETE FROM profile_applications WHERE user_id = ?`).run(
        userId
      );
      db.prepare(`DELETE FROM private_member_details WHERE user_id = ?`).run(
        userId
      );
      db.prepare(`DELETE FROM rose_bookings WHERE member_user_id = ?`).run(
        userId
      );
      if (profileId) {
        db.prepare(`DELETE FROM rose_bookings WHERE profile_id = ?`).run(
          profileId
        );
        db.prepare(`DELETE FROM reports WHERE reported_profile_id = ?`).run(
          profileId
        );
        db.prepare(`DELETE FROM user_blocks WHERE blocked_profile_id = ?`).run(
          profileId
        );
      }
      db.prepare(`DELETE FROM user_blocks WHERE blocker_user_id = ?`).run(
        userId
      );
      db.prepare(`DELETE FROM agent_support_messages WHERE user_id = ?`).run(
        userId
      );
      db.prepare(`DELETE FROM sessions WHERE user_id = ?`).run(userId);
      db.prepare(`UPDATE notifications SET user_id = NULL WHERE user_id = ?`).run(
        userId
      );
      db.prepare(`DELETE FROM member_profiles WHERE user_id = ?`).run(userId);
      db.prepare(`DELETE FROM users WHERE id = ? AND role != 'admin'`).run(
        userId
      );
    }

    for (const fname of [...photoFilenames, ...docFilenames]) {
      db.prepare(`DELETE FROM media_blobs WHERE filename = ?`).run(fname);
    }

    db.exec('COMMIT;');
  } catch (err) {
    try {
      db.exec('ROLLBACK;');
    } catch {}
    throw err;
  }

  recordAuditLog(
    params.adminUserId,
    'revoke_and_delete_member',
    'approved_emails',
    approvedEmailId,
    {
      email: resolvedEmail,
      nickname,
      deletedUserId: userId,
      deletedProfileId: profileId,
      reason: params.reason || null,
    }
  );

  // Clean up local disk files
  tryRemoveLocalFiles(Array.from(photoFilenames), 'uploads/photos');
  tryRemoveLocalFiles(Array.from(docFilenames), 'private-docs');

  // Clean up Supabase Storage objects + Supabase Postgres rows in FK-safe order
  const storageKeys = [
    ...Array.from(photoFilenames).map((f) => `photos/${f}`),
    ...Array.from(docFilenames).map((f) => `private-docs/${f}`),
  ];
  await deleteFromSupabaseMediaBucket(storageKeys);

  if (photoIds.length > 0) {
    await deleteFromSupabase('member_photos', 'id', photoIds);
  }
  if (changeReqIds.length > 0) {
    await deleteFromSupabase('profile_change_requests', 'id', changeReqIds);
  }
  if (appIds.length > 0) {
    await deleteFromSupabase('profile_applications', 'id', appIds);
  }
  if (privateDetailIds.length > 0) {
    await deleteFromSupabase('private_member_details', 'id', privateDetailIds);
  }
  if (bookingIds.length > 0) {
    await deleteFromSupabase('rose_bookings', 'id', bookingIds);
  }
  if (reportIds.length > 0) {
    await deleteFromSupabase('reports', 'id', reportIds);
  }
  if (blockIds.length > 0) {
    await deleteFromSupabase('user_blocks', 'id', blockIds);
  }
  if (supportMsgIds.length > 0) {
    await deleteFromSupabase('agent_support_messages', 'id', supportMsgIds);
  }
  if (resolvedEmail) {
    await deleteFromSupabase('verification_codes', 'email', resolvedEmail);
  }
  if (profileId) {
    await deleteFromSupabase('member_profiles', 'id', profileId);
  }
  if (userId) {
    await deleteFromSupabase('users', 'id', userId);
  }

  await flushToSupabase(['approved_emails', 'audit_logs']);

  return {
    ok: true,
    email: resolvedEmail,
    nickname,
    deletedUserId: userId,
    deletedProfileId: profileId,
    approvedEmailId,
  };
}
