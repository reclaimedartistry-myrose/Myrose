import 'server-only';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const MAX_MEMBER_MEDIA_BYTES = 50 * 1024 * 1024; // 50 MB

const ALLOWED_MEDIA_MIMES: Record<string, { ext: string; mediaType: 'image' | 'video' }> = {
  'image/jpeg': { ext: '.jpg', mediaType: 'image' },
  'image/jpg': { ext: '.jpg', mediaType: 'image' },
  'image/png': { ext: '.png', mediaType: 'image' },
  'image/webp': { ext: '.webp', mediaType: 'image' },
  'video/mp4': { ext: '.mp4', mediaType: 'video' },
  'video/webm': { ext: '.webm', mediaType: 'video' },
  'video/quicktime': { ext: '.mov', mediaType: 'video' },
  'video/ogg': { ext: '.ogv', mediaType: 'video' },
};

const ALLOWED_DOC_MIMES: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
};

function getStorageBaseDir(): string {
  if (process.env.VERCEL) {
    const tmpFallback = path.join('/tmp', 'myrose-data');
    fs.mkdirSync(tmpFallback, { recursive: true });
    return tmpFallback;
  }
  const preferred = path.join(process.cwd(), 'data');
  try {
    fs.mkdirSync(preferred, { recursive: true });
    const probe = path.join(preferred, '.storage-write-check');
    fs.writeFileSync(probe, 'ok');
    fs.unlinkSync(probe);
    return preferred;
  } catch {
    const fallback = path.join('/tmp', 'myrose-data');
    fs.mkdirSync(fallback, { recursive: true });
    return fallback;
  }
}

export function resolveMediaInfo(
  mimeType: string,
  originalName = ''
): { ext: string; mediaType: 'image' | 'video' } | null {
  const cleanMime = mimeType.toLowerCase().trim();
  if (ALLOWED_MEDIA_MIMES[cleanMime]) {
    return ALLOWED_MEDIA_MIMES[cleanMime];
  }
  const lowerExt = path.extname(originalName).toLowerCase();
  if (['.jpg', '.jpeg'].includes(lowerExt)) return { ext: '.jpg', mediaType: 'image' };
  if (lowerExt === '.png') return { ext: '.png', mediaType: 'image' };
  if (lowerExt === '.webp') return { ext: '.webp', mediaType: 'image' };
  if (lowerExt === '.mp4') return { ext: '.mp4', mediaType: 'video' };
  if (lowerExt === '.webm') return { ext: '.webm', mediaType: 'video' };
  if (lowerExt === '.mov') return { ext: '.mov', mediaType: 'video' };
  return null;
}

export async function saveMemberPhotoUpload(file: File): Promise<{
  filename: string;
  publicServeUrl: string;
  mediaType: 'image' | 'video';
  fileSizeBytes: number;
}> {
  const info = resolveMediaInfo(file.type, file.name);
  if (!info) {
    throw new Error(
      'Unsupported format. Please upload a Photo (JPG, PNG, WebP) or Video (MP4, WebM, MOV).'
    );
  }
  if (file.size > MAX_MEMBER_MEDIA_BYTES) {
    throw new Error('File exceeds maximum 50MB upload limit.');
  }

  const photosDir = path.join(getStorageBaseDir(), 'uploads', 'photos');
  fs.mkdirSync(photosDir, { recursive: true });

  const filename = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${info.ext}`;
  const fullPath = path.join(photosDir, filename);
  const arrayBuffer = await file.arrayBuffer();
  fs.writeFileSync(fullPath, Buffer.from(arrayBuffer));

  return {
    filename,
    publicServeUrl: `/api/media/photo/${filename}`,
    mediaType: info.mediaType,
    fileSizeBytes: file.size,
  };
}

export async function appendAndFinalizeChunkedMedia(params: {
  uploadId: string;
  chunkIndex: number;
  totalChunks: number;
  totalSize: number;
  mimeType: string;
  originalName: string;
  chunkBlob: Blob;
}): Promise<
  | { completed: false; receivedChunk: number }
  | {
      completed: true;
      filename: string;
      publicServeUrl: string;
      mediaType: 'image' | 'video';
      fileSizeBytes: number;
    }
> {
  const info = resolveMediaInfo(params.mimeType, params.originalName);
  if (!info) {
    throw new Error(
      'Unsupported format. Please upload a Photo (JPG, PNG, WebP) or Video (MP4, WebM, MOV).'
    );
  }
  if (params.totalSize > MAX_MEMBER_MEDIA_BYTES) {
    throw new Error('File exceeds maximum 50MB upload limit.');
  }

  const safeUploadId = params.uploadId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  if (!safeUploadId) {
    throw new Error('Invalid upload session ID.');
  }

  const tmpDir = path.join(getStorageBaseDir(), 'uploads', 'tmp');
  const photosDir = path.join(getStorageBaseDir(), 'uploads', 'photos');
  fs.mkdirSync(tmpDir, { recursive: true });
  fs.mkdirSync(photosDir, { recursive: true });

  const partPath = path.join(tmpDir, `${safeUploadId}.part`);
  const chunkBuffer = Buffer.from(await params.chunkBlob.arrayBuffer());

  if (params.chunkIndex === 0 && fs.existsSync(partPath)) {
    fs.unlinkSync(partPath);
  }

  fs.appendFileSync(partPath, chunkBuffer);

  const stat = fs.statSync(partPath);
  if (stat.size > MAX_MEMBER_MEDIA_BYTES) {
    fs.unlinkSync(partPath);
    throw new Error('Uploaded file exceeded maximum 50MB limit.');
  }

  if (params.chunkIndex + 1 < params.totalChunks) {
    return { completed: false, receivedChunk: params.chunkIndex };
  }

  const filename = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${info.ext}`;
  const finalPath = path.join(photosDir, filename);
  fs.renameSync(partPath, finalPath);

  return {
    completed: true,
    filename,
    publicServeUrl: `/api/media/photo/${filename}`,
    mediaType: info.mediaType,
    fileSizeBytes: stat.size,
  };
}

export function getStoredMediaPathAndMime(filename: string): {
  fullPath: string;
  size: number;
  contentType: string;
  isVideo: boolean;
} | null {
  const safeName = path.basename(filename);
  const fullPath = path.join(getStorageBaseDir(), 'uploads', 'photos', safeName);
  if (!fs.existsSync(fullPath)) return null;

  const stat = fs.statSync(fullPath);
  const ext = path.extname(safeName).toLowerCase();
  const contentType =
    ext === '.png'
      ? 'image/png'
      : ext === '.webp'
        ? 'image/webp'
        : ext === '.mp4'
          ? 'video/mp4'
          : ext === '.webm'
            ? 'video/webm'
            : ext === '.mov'
              ? 'video/quicktime'
              : ext === '.ogv'
                ? 'video/ogg'
                : 'image/jpeg';

  return {
    fullPath,
    size: stat.size,
    contentType,
    isVideo: contentType.startsWith('video/'),
  };
}

export function readStoredPhotoFile(filename: string): {
  buffer: Buffer;
  contentType: string;
} | null {
  const meta = getStoredMediaPathAndMime(filename);
  if (!meta) return null;
  return {
    buffer: fs.readFileSync(meta.fullPath),
    contentType: meta.contentType,
  };
}

/**
 * Stores identity verification documents in a strictly isolated directory
 * outside `/public` so they can NEVER be accessed via static URLs.
 */
export async function savePrivateIdentityDocument(file: File, userId: string): Promise<string> {
  const ext = ALLOWED_DOC_MIMES[file.type];
  if (!ext) {
    throw new Error('Unsupported identity document format. Upload JPG, PNG, WebP, or PDF.');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Identity document exceeds maximum 15MB file size.');
  }

  const docsDir = path.join(getStorageBaseDir(), 'private-docs');
  fs.mkdirSync(docsDir, { recursive: true });

  const filename = `id-${userId}-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
  const fullPath = path.join(docsDir, filename);
  const arrayBuffer = await file.arrayBuffer();
  fs.writeFileSync(fullPath, Buffer.from(arrayBuffer), { mode: 0o600 });

  return filename;
}

export function readPrivateIdentityDocument(storagePath: string): {
  buffer: Buffer;
  contentType: string;
} | null {
  const safeName = path.basename(storagePath);
  const fullPath = path.join(getStorageBaseDir(), 'private-docs', safeName);
  if (!fs.existsSync(fullPath)) return null;

  const ext = path.extname(safeName).toLowerCase();
  const contentType =
    ext === '.pdf'
      ? 'application/pdf'
      : ext === '.png'
        ? 'image/png'
        : ext === '.webp'
          ? 'image/webp'
          : 'image/jpeg';

  return {
    buffer: fs.readFileSync(fullPath),
    contentType,
  };
}
