'use client';

const MAX_IMAGE_DIMENSION_PX = 1600;
const TARGET_IMAGE_QUALITY = 0.85;
const MAX_POSTER_DIMENSION_PX = 720;

function loadImageElement(objectUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode image file.'));
    img.src = objectUrl;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((b) => resolve(b), mimeType, quality);
  });
}

/**
 * Compresses & resizes large phone camera photos (e.g. 8-15 MB) down to crisp ~180-300 KB
 * WebP (with JPEG fallback) at up to 1600px so uploads succeed fast and display instantly.
 */
export async function optimizeImageFileForUpload(file: File): Promise<File> {
  if (typeof window === 'undefined' || !file.type.startsWith('image/')) {
    return file;
  }

  // Already compact WebP under 260 KB — return directly
  if (file.type === 'image/webp' && file.size <= 260 * 1024) {
    return file;
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    if (!srcW || !srcH) return file;

    const scale = Math.min(1, MAX_IMAGE_DIMENSION_PX / Math.max(srcW, srcH));
    const dstW = Math.max(1, Math.round(srcW * scale));
    const dstH = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = dstW;
    canvas.height = dstH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, dstW, dstH);

    let outBlob = await canvasToBlob(canvas, 'image/webp', TARGET_IMAGE_QUALITY);
    let outMime = 'image/webp';
    let outExt = '.webp';

    if (!outBlob || outBlob.type !== 'image/webp') {
      outBlob = await canvasToBlob(canvas, 'image/jpeg', 0.86);
      outMime = 'image/jpeg';
      outExt = '.jpg';
    }

    if (!outBlob) return file;

    // Keep original if somehow smaller and already standard JPEG/PNG/WebP under 1600px
    if (scale === 1 && outBlob.size >= file.size) {
      return file;
    }

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'rose-photo';
    return new File([outBlob], `${baseName}${outExt}`, {
      type: outMime,
      lastModified: Date.now(),
    });
  } catch {
    return file;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Extracts a lightweight WebP/JPEG poster frame from a selected video file on the client
 * so video thumbnails & <video poster="..."> render immediately on iOS, Android & Desktop.
 */
export async function extractVideoPosterFile(videoFile: File): Promise<File | null> {
  if (typeof window === 'undefined') return null;

  const objectUrl = URL.createObjectURL(videoFile);
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    video.setAttribute('webkit-playsinline', 'true');

    let settled = false;
    const finish = (result: File | null) => {
      if (settled) return;
      settled = true;
      URL.revokeObjectURL(objectUrl);
      video.removeAttribute('src');
      video.load();
      resolve(result);
    };

    const timeoutId = window.setTimeout(() => finish(null), 5000);

    video.onerror = () => {
      window.clearTimeout(timeoutId);
      finish(null);
    };

    video.onloadedmetadata = () => {
      const targetTime =
        Number.isFinite(video.duration) && video.duration > 0.8
          ? 0.4
          : Number.isFinite(video.duration) && video.duration > 0.1
            ? 0.05
            : 0;
      try {
        video.currentTime = targetTime;
      } catch {
        window.clearTimeout(timeoutId);
        finish(null);
      }
    };

    video.onseeked = async () => {
      window.clearTimeout(timeoutId);
      try {
        const vw = video.videoWidth || 480;
        const vh = video.videoHeight || 640;
        const scale = Math.min(1, MAX_POSTER_DIMENSION_PX / Math.max(vw, vh));
        const cw = Math.max(1, Math.round(vw * scale));
        const ch = Math.max(1, Math.round(vh * scale));

        const canvas = document.createElement('canvas');
        canvas.width = cw;
        canvas.height = ch;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          finish(null);
          return;
        }
        ctx.drawImage(video, 0, 0, cw, ch);

        let blob = await canvasToBlob(canvas, 'image/webp', 0.82);
        let mime = 'image/webp';
        let ext = '.webp';
        if (!blob || blob.type !== 'image/webp') {
          blob = await canvasToBlob(canvas, 'image/jpeg', 0.84);
          mime = 'image/jpeg';
          ext = '.jpg';
        }
        if (!blob) {
          finish(null);
          return;
        }
        finish(new File([blob], `video-poster${ext}`, { type: mime, lastModified: Date.now() }));
      } catch {
        finish(null);
      }
    };

    video.src = objectUrl;
  });
}
