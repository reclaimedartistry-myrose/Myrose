import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { readStoredPhotoFile } from '@/lib/storage';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params;
  const ctx = await getAuthContext();
  const db = getDb();

  const publicUrl = `/api/media/photo/${filename}`;
  const photoRow = db
    .prepare(
      `SELECT mp.user_id, mp.approval_status, prof.status AS profile_status
       FROM member_photos mp
       LEFT JOIN member_profiles prof ON prof.id = mp.profile_id
       WHERE mp.photo_url = ? LIMIT 1`
    )
    .get(publicUrl) as
    | { user_id: string; approval_status: string; profile_status: string | null }
    | undefined;

  if (!photoRow) {
    return new NextResponse('Not found', { status: 404 });
  }

  const isOwner = ctx.user?.id === photoRow.user_id;
  const isApprovedPublic =
    photoRow.approval_status === 'approved' &&
    photoRow.profile_status === 'approved' &&
    Boolean(ctx.activeMembership || ctx.isAdmin);

  if (!ctx.isAdmin && !isOwner && !isApprovedPublic) {
    return new NextResponse('Forbidden', { status: 403 });
  }

  const file = readStoredPhotoFile(filename);
  if (!file) {
    return new NextResponse('Not found', { status: 404 });
  }

  return new NextResponse(new Uint8Array(file.buffer), {
    status: 200,
    headers: {
      'Content-Type': file.contentType,
      'Cache-Control': 'private, max-age=3600',
    },
  });
}
