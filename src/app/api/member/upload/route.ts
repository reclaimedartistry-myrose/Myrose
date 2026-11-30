import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { saveMemberPhotoUpload, savePrivateIdentityDocument } from '@/lib/storage';

export async function POST(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx.user || ctx.user.role !== 'member') {
    return NextResponse.json({ error: 'Member authentication required.' }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const uploadType = String(formData.get('type') || 'photo');
    const file = formData.get('file');

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'No file selected for upload.' }, { status: 400 });
    }

    const db = getDb();
    const nowIso = new Date().toISOString();

    if (uploadType === 'id_document') {
      const storagePath = await savePrivateIdentityDocument(file, ctx.user.id);
      db.prepare(
        `UPDATE private_member_details
         SET id_document_storage_path = ?, updated_at = ?
         WHERE user_id = ?`
      ).run(storagePath, nowIso, ctx.user.id);

      return NextResponse.json({
        ok: true,
        idDocumentUploaded: true,
        storagePath: 'uploaded-private-document',
      });
    }

    // Public profile photograph upload
    const isPrimary = String(formData.get('isPrimary') || 'false') === 'true';
    const saved = await saveMemberPhotoUpload(file);

    const profileRow = db
      .prepare(`SELECT id FROM member_profiles WHERE user_id = ? LIMIT 1`)
      .get(ctx.user.id) as { id: string } | undefined;

    if (!profileRow) {
      return NextResponse.json({ error: 'Profile draft not initialized.' }, { status: 400 });
    }

    const existingPhotos = db
      .prepare(`SELECT COUNT(*) AS cnt FROM member_photos WHERE user_id = ?`)
      .get(ctx.user.id) as { cnt: number };

    const makePrimary = isPrimary || existingPhotos.cnt === 0;
    if (makePrimary) {
      db.prepare(`UPDATE member_photos SET is_primary = 0 WHERE user_id = ?`).run(ctx.user.id);
      db.prepare(`UPDATE member_profiles SET primary_photo_url = ?, updated_at = ? WHERE id = ?`).run(
        saved.publicServeUrl,
        nowIso,
        profileRow.id
      );
    }

    const photoId = crypto.randomUUID();
    db.prepare(
      `INSERT INTO member_photos (id, user_id, profile_id, photo_url, is_primary, approval_status, display_order, created_at)
       VALUES (?, ?, ?, ?, ?, 'pending', ?, ?)`
    ).run(
      photoId,
      ctx.user.id,
      profileRow.id,
      saved.publicServeUrl,
      makePrimary ? 1 : 0,
      existingPhotos.cnt,
      nowIso
    );

    return NextResponse.json({
      ok: true,
      photo: {
        id: photoId,
        photoUrl: saved.publicServeUrl,
        isPrimary: makePrimary,
        approvalStatus: 'pending',
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Upload failed.';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx.user || ctx.user.role !== 'member') {
    return NextResponse.json({ error: 'Member authentication required.' }, { status: 401 });
  }

  const photoId = req.nextUrl.searchParams.get('photoId');
  if (!photoId) {
    return NextResponse.json({ error: 'photoId is required.' }, { status: 400 });
  }

  const db = getDb();
  db.prepare(`DELETE FROM member_photos WHERE id = ? AND user_id = ?`).run(
    photoId,
    ctx.user.id
  );

  // Reassign primary photo if needed
  const remaining = db
    .prepare(
      `SELECT id, photo_url FROM member_photos WHERE user_id = ? ORDER BY is_primary DESC, display_order ASC LIMIT 1`
    )
    .get(ctx.user.id) as { id: string; photo_url: string } | undefined;

  if (remaining) {
    db.prepare(`UPDATE member_photos SET is_primary = 1 WHERE id = ?`).run(remaining.id);
    db.prepare(`UPDATE member_profiles SET primary_photo_url = ? WHERE user_id = ?`).run(
      remaining.photo_url,
      ctx.user.id
    );
  } else {
    db.prepare(`UPDATE member_profiles SET primary_photo_url = '' WHERE user_id = ?`).run(
      ctx.user.id
    );
  }

  return NextResponse.json({ ok: true });
}
