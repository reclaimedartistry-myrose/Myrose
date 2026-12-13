import fs from 'node:fs';
import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/auth';
import { getDb, isApprovedRoseMember } from '@/lib/db';
import {
  ensureStoredMediaAvailable,
  getStoredMediaPathAndMime,
} from '@/lib/storage';

async function handleMediaRequest(
  req: NextRequest,
  context: { params: Promise<{ filename: string }> },
  headOnly: boolean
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
       WHERE mp.photo_url = ? OR mp.poster_url = ?
       LIMIT 1`
    )
    .get(publicUrl, publicUrl) as
    | { user_id: string; approval_status: string; profile_status: string | null }
    | undefined;

  if (!photoRow) {
    return new NextResponse('Not found', { status: 404 });
  }

  const isOwner = ctx.user?.id === photoRow.user_id;
  const isViewerApprovedRose =
    ctx.user?.role === 'member' ? isApprovedRoseMember(ctx.user.id, db) : false;

  const isApprovedPublic =
    photoRow.approval_status === 'approved' &&
    photoRow.profile_status === 'approved' &&
    Boolean(ctx.activeMembership || ctx.isAdmin || isViewerApprovedRose);

  if (!ctx.isAdmin && !isOwner && !isApprovedPublic) {
    return new NextResponse('Forbidden', { status: 403 });
  }

  // Block direct top-level browser address-bar downloads ("Open in New Tab") while never blocking <video>/<img> fetches
  const fetchDest = req.headers.get('sec-fetch-dest');
  const fetchMode = req.headers.get('sec-fetch-mode');
  if (fetchDest === 'document' && fetchMode === 'navigate' && !ctx.isAdmin) {
    return new NextResponse('Direct media download is prohibited.', { status: 403 });
  }

  await ensureStoredMediaAvailable(filename);
  const meta = getStoredMediaPathAndMime(filename);
  if (!meta) {
    return new NextResponse('Not found', { status: 404 });
  }

  const etag = `"mr-${filename}-${meta.size}"`;
  const securityHeaders: Record<string, string> = {
    'X-Content-Type-Options': 'nosniff',
    'X-Robots-Tag': 'noindex, noimageindex, noarchive, nosnippet',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Content-Disposition': 'inline',
    'Cache-Control': 'private, max-age=86400, stale-while-revalidate=604800',
    'Accept-Ranges': 'bytes',
    ETag: etag,
  };

  if (!meta.isVideo && req.headers.get('if-none-match') === etag) {
    return new NextResponse(null, { status: 304, headers: securityHeaders });
  }

  if (headOnly) {
    return new NextResponse(null, {
      status: 200,
      headers: {
        ...securityHeaders,
        'Content-Type': meta.contentType,
        'Content-Length': String(meta.size),
      },
    });
  }

  // Support HTTP Byte-Range streaming for smooth MP4/WebM/MOV video playback on iOS Safari, Android Chrome & Desktop
  const range = req.headers.get('range');
  if (range) {
    const match = /bytes=(\d*)-(\d*)/.exec(range);
    const start = match && match[1] ? parseInt(match[1], 10) : 0;
    const maxChunk = 4 * 1024 * 1024; // 4 MB chunks for instant video start & scrub
    const end =
      match && match[2]
        ? Math.min(meta.size - 1, parseInt(match[2], 10))
        : Math.min(meta.size - 1, start + maxChunk - 1);

    if (start >= meta.size || start > end) {
      return new NextResponse(null, {
        status: 416,
        headers: { ...securityHeaders, 'Content-Range': `bytes */${meta.size}` },
      });
    }

    const chunkLen = end - start + 1;
    const fd = fs.openSync(/*turbopackIgnore: true*/ meta.fullPath, 'r');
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
      },
    });
  }

  const fullBuf = fs.readFileSync(/*turbopackIgnore: true*/ meta.fullPath);
  return new NextResponse(new Uint8Array(fullBuf), {
    status: 200,
    headers: {
      ...securityHeaders,
      'Content-Type': meta.contentType,
      'Content-Length': String(meta.size),
    },
  });
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ filename: string }> }
) {
  return handleMediaRequest(req, context, false);
}

export async function HEAD(
  req: NextRequest,
  context: { params: Promise<{ filename: string }> }
) {
  return handleMediaRequest(req, context, true);
}
