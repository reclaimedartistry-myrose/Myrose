import fs from 'node:fs';
import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { getStoredMediaPathAndMime } from '@/lib/storage';

export async function GET(
  req: NextRequest,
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

  // Block direct address-bar navigation / external saving ("Open Image in New Tab" -> 403)
  const fetchDest = req.headers.get('sec-fetch-dest');
  if (fetchDest === 'document' && !ctx.isAdmin) {
    return new NextResponse('Direct media download is prohibited.', { status: 403 });
  }

  const meta = getStoredMediaPathAndMime(filename);
  if (!meta) {
    return new NextResponse('Not found', { status: 404 });
  }

  const securityHeaders: Record<string, string> = {
    'X-Content-Type-Options': 'nosniff',
    'X-Robots-Tag': 'noindex, noimageindex, noarchive, nosnippet',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Content-Disposition': 'inline',
    'Cache-Control': 'private, no-store, no-cache, must-revalidate',
  };

  // Support HTTP Byte-Range streaming for smooth MP4/WebM/MOV video playback on mobile & desktop
  const range = req.headers.get('range');
  if (range && meta.isVideo) {
    const match = /bytes=(\d*)-(\d*)/.exec(range);
    const start = match && match[1] ? parseInt(match[1], 10) : 0;
    const end =
      match && match[2]
        ? Math.min(meta.size - 1, parseInt(match[2], 10))
        : Math.min(meta.size - 1, start + 2 * 1024 * 1024 - 1);

    if (start >= meta.size || start > end) {
      return new NextResponse(null, {
        status: 416,
        headers: { ...securityHeaders, 'Content-Range': `bytes */${meta.size}` },
      });
    }

    const chunkLen = end - start + 1;
    const fd = fs.openSync(meta.fullPath, 'r');
    const buf = Buffer.alloc(chunkLen);
    fs.readSync(fd, buf, 0, chunkLen, start);
    fs.closeSync(fd);

    return new NextResponse(new Uint8Array(buf), {
      status: 206,
      headers: {
        ...securityHeaders,
        'Content-Type': meta.contentType,
        'Content-Length': String(chunkLen),
        'Content-Range': `bytes ${start}-${end}/${meta.size}`,
        'Accept-Ranges': 'bytes',
      },
    });
  }

  const fullBuf = fs.readFileSync(meta.fullPath);
  return new NextResponse(new Uint8Array(fullBuf), {
    status: 200,
    headers: {
      ...securityHeaders,
      'Content-Type': meta.contentType,
      'Content-Length': String(meta.size),
      'Accept-Ranges': 'bytes',
    },
  });
}
