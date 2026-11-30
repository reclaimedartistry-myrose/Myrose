import 'server-only';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ALLOWED_IMAGE_MIMES: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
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

export async function saveMemberPhotoUpload(file: File): Promise<{
  filename: string;
  publicServeUrl: string;
}> {
  const ext = ALLOWED_IMAGE_MIMES[file.type];
  if (!ext) {
    throw new Error('Unsupported photograph format. Please upload a JPG, PNG, or WebP image.');
  }
  if (file.size > 8 * 1024 * 1024) {
    throw new Error('Photograph exceeds maximum 8MB file size.');
  }

  const photosDir = path.join(getStorageBaseDir(), 'uploads', 'photos');
  fs.mkdirSync(photosDir, { recursive: true });

  const filename = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
  const fullPath = path.join(photosDir, filename);
  const arrayBuffer = await file.arrayBuffer();
  fs.writeFileSync(fullPath, Buffer.from(arrayBuffer));

  return {
    filename,
    publicServeUrl: `/api/media/photo/${filename}`,
  };
}

export function readStoredPhotoFile(filename: string): {
  buffer: Buffer;
  contentType: string;
} | null {
  const safeName = path.basename(filename);
  const fullPath = path.join(getStorageBaseDir(), 'uploads', 'photos', safeName);
  if (!fs.existsSync(fullPath)) return null;

  const ext = path.extname(safeName).toLowerCase();
  const contentType =
    ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';

  return {
    buffer: fs.readFileSync(fullPath),
    contentType,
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
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Identity document exceeds maximum 10MB file size.');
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
