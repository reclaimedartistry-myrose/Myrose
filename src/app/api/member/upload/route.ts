import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/auth';
import { getDb } from '@/lib/db';
import {
  appendAndFinalizeChunkedMedia,
  saveMemberPhotoUpload,
  savePrivateIdentityDocument,
} from '@/lib/storage';

export async function POST(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx.user || ctx.user.role !== 'member') {
    return NextResponse.json({ error: 'Member authentication required.' }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const uploadType = String(formData.get('type') || 'photo');
    const db = getDb();
    const nowIso = new Date().toISOString();

    if (uploadType === 'id_document') {
      const file = formData.get('file');
      if (!(file instanceof File)) {
        return NextResponse.json({ error: 'No document file selected.' }, { status: 400 });
      }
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

    const profileRow = db
      .prepare(`SELECT id, status FROM member_profiles WHERE user_id = ? LIMIT 1`)
      .get(ctx.user.id) as { id: string; status: string } | undefined;

    if (!profileRow) {
      return NextResponse.json({ error: 'Profile draft not initialized.' }, { status: 400 });
    }

    const isPrimaryReq = String(formData.get('isPrimary') || 'false') === 'true';

    // Support chunked uploads (up to 50MB across 3MB chunks) for large photos & videos
    const uploadId = formData.get('uploadId');
    let savedMedia: {
      filename: string;
      publicServeUrl: string;
      mediaType: 'image' | 'video';
      fileSizeBytes: number;
    };

    if (typeof uploadId === 'string' && uploadId.length > 0) {
      const chunk = formData.get('chunk');
      if (!(chunk instanceof Blob)) {
        return NextResponse.json({ error: 'Missing media chunk payload.' }, { status: 400 });
      }
      const chunkResult = await appendAndFinalizeChunkedMedia({
        uploadId,
        chunkIndex: Number(formData.get('chunkIndex') || 0),
        totalChunks: Number(formData.get('totalChunks') || 1),
        totalSize: Number(formData.get('totalSize') || chunk.size),
        mimeType: String(formData.get('mimeType') || chunk.type || ''),
        originalName: String(formData.get('originalName') || 'upload.mp4'),
        chunkBlob: chunk,
      });

      if (!chunkResult.completed) {
        return NextResponse.json({
          ok: true,
          completed: false,
          receivedChunk: chunkResult.receivedChunk,
        });
      }
      savedMedia = chunkResult;
    } else {
      const file = formData.get('file');
      if (!(file instanceof File)) {
        return NextResponse.json({ error: 'No photo or video selected.' }, { status: 400 });
      }
      savedMedia = await saveMemberPhotoUpload(file);
    }

    const existingPhotos = db
      .prepare(
        `SELECT COUNT(*) AS cnt,
                SUM(CASE WHEN media_type = 'image' THEN 1 ELSE 0 END) AS img_cnt
         FROM member_photos WHERE user_id = ?`
      )
      .get(ctx.user.id) as { cnt: number; img_cnt: number | null };

    // Only images should be set as circular avatar primary cover
    const makePrimary =
      savedMedia.mediaType === 'image' &&
      (isPrimaryReq || Number(existingPhotos.img_cnt || 0) === 0);

    if (makePrimary) {
      db.prepare(`UPDATE member_photos SET is_primary = 0 WHERE user_id = ?`).run(ctx.user.id);
      db.prepare(
        `UPDATE member_profiles SET primary_photo_url = ?, updated_at = ? WHERE id = ?`
      ).run(savedMedia.publicServeUrl, nowIso, profileRow.id);
    }

    // Approved Roses get immediate live media display in their customer profile slider;
    // unapproved applicants stay pending until admin approval.
    const approvalStatus = profileRow.status === 'approved' ? 'approved' : 'pending';
    const photoId = crypto.randomUUID();

    db.prepare(
      `INSERT INTO member_photos (
         id, user_id, profile_id, photo_url, media_type, file_size_bytes,
         is_primary, approval_status, display_order, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      photoId,
      ctx.user.id,
      profileRow.id,
      savedMedia.publicServeUrl,
      savedMedia.mediaType,
      savedMedia.fileSizeBytes,
      makePrimary ? 1 : 0,
      approvalStatus,
      existingPhotos.cnt,
      nowIso
    );

    return NextResponse.json({
      ok: true,
      completed: true,
      photo: {
        id: photoId,
        photoUrl: savedMedia.publicServeUrl,
        mediaType: savedMedia.mediaType,
        fileSizeBytes: savedMedia.fileSizeBytes,
        isPrimary: makePrimary,
        approvalStatus,
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Upload failed.';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx.user || ctx.user.role !== 'member') {
    return NextResponse.json({ error: 'Member authentication required.' }, { status: 401 });
  }

  const body = (await req.json()) as { photoId?: string };
  if (!body.photoId) {
    return NextResponse.json({ error: 'photoId is required.' }, { status: 400 });
  }

  const db = getDb();
  const target = db
    .prepare(
      `SELECT id, photo_url, media_type, profile_id FROM member_photos WHERE id = ? AND user_id = ? LIMIT 1`
    )
    .get(body.photoId, ctx.user.id) as
    | { id: string; photo_url: string; media_type: string; profile_id: string }
    | undefined;

  if (!target || target.media_type === 'video') {
    return NextResponse.json(
      { error: 'Please select a photograph as your primary cover portrait.' },
      { status: 400 }
    );
  }

  db.prepare(`UPDATE member_photos SET is_primary = 0 WHERE user_id = ?`).run(ctx.user.id);
  db.prepare(`UPDATE member_photos SET is_primary = 1 WHERE id = ?`).run(target.id);
  db.prepare(`UPDATE member_profiles SET primary_photo_url = ?, updated_at = ? WHERE id = ?`).run(
    target.photo_url,
    new Date().toISOString(),
    target.profile_id
  );

  return NextResponse.json({ ok: true });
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

  // Reassign primary photo to remaining image if needed
  const remaining = db
    .prepare(
      `SELECT id, photo_url FROM member_photos
       WHERE user_id = ? AND media_type = 'image'
       ORDER BY is_primary DESC, display_order ASC LIMIT 1`
    )
    .get(ctx.user.id) as { id: string; photo_url: string } | undefined;

  if (remaining) {
    db.prepare(`UPDATE member_photos SET is_primary = 1 WHERE id = ?`).run(remaining.id);
    db.prepare(`UPDATE member_profiles SET primary_photo_url = ? WHERE user_id = ?`).run(
      remaining.photo_url,
      ctx.user.id
    );
  }

  return NextResponse.json({ ok: true });
}
