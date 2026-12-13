'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronLeft,
  ChevronRight,
  Expand,
  Film,
  PlayCircle,
  X,
} from '@/components/PremiumIcons';
import type { PublicPhoto } from '@/lib/types';

interface ModernMediaSliderProps {
  nickname: string;
  primaryPhotoUrl: string;
  mediaItems: PublicPhoto[];
}

const FALLBACK_ROSE_IMAGE = '/images/center-rose.webp?v=3';

function isVideoItem(item: PublicPhoto): boolean {
  if (item.mediaType === 'video') return true;
  return /\.(mp4|webm|mov|ogv)(\?|$)/i.test(item.photoUrl);
}

function appendRetryParam(url: string, retryCount: number): string {
  if (!retryCount || !url) return url || FALLBACK_ROSE_IMAGE;
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}r=${retryCount}`;
}

function ResilientImage({
  src,
  alt,
  className,
  eager = false,
}: {
  src: string;
  alt: string;
  className: string;
  eager?: boolean;
}) {
  const [retryCount, setRetryCount] = useState(0);
  const [useFallback, setUseFallback] = useState(!src);

  useEffect(() => {
    setRetryCount(0);
    setUseFallback(!src);
  }, [src]);

  const effectiveSrc = useFallback
    ? FALLBACK_ROSE_IMAGE
    : appendRetryParam(src, retryCount);

  return (
    <img
      src={effectiveSrc}
      alt={alt}
      draggable={false}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      onError={() => {
        if (!useFallback && retryCount < 1 && src) {
          setRetryCount((c) => c + 1);
        } else if (!useFallback) {
          setUseFallback(true);
        }
      }}
      className={
        useFallback
          ? 'h-full w-full bg-[#1C040C] object-contain p-6 opacity-90'
          : className
      }
    />
  );
}

function ResilientVideoPlayer({
  src,
  poster,
  className,
}: {
  src: string;
  poster?: string | null;
  className: string;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    setRetryCount(0);
    setPlaying(false);
  }, [src]);

  const effectiveSrc = appendRetryParam(src, retryCount);

  const handleTapPlay = async () => {
    const el = videoRef.current;
    if (!el) return;
    try {
      if (el.paused) {
        await el.play();
      } else {
        el.pause();
      }
    } catch {
      try {
        el.muted = true;
        await el.play();
      } catch {
        // Native controls remain interactive
      }
    }
  };

  return (
    <div className="relative h-full w-full bg-black">
      <video
        ref={videoRef}
        key={effectiveSrc}
        controls
        playsInline
        webkit-playsinline="true"
        preload="metadata"
        poster={poster || undefined}
        controlsList="nodownload noplaybackrate noremoteplayback"
        disablePictureInPicture
        disableRemotePlayback
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onError={() => {
          if (retryCount < 1) {
            setRetryCount((c) => c + 1);
          }
        }}
        onContextMenu={(e) => e.preventDefault()}
        className={className}
      >
        <source src={effectiveSrc} type="video/mp4" />
        <source src={effectiveSrc} type="video/webm" />
        <source src={effectiveSrc} />
      </video>

      {!playing && (
        <button
          type="button"
          onClick={handleTapPlay}
          aria-label="Play video"
          className="pointer-events-auto absolute left-1/2 top-1/2 z-10 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/35 bg-[#E11D48]/85 text-white shadow-[0_10px_28px_rgba(0,0,0,0.65)] backdrop-blur-md transition hover:scale-105 hover:bg-[#F43F6E] active:scale-95"
        >
          <PlayCircle className="h-6 w-6" />
        </button>
      )}
    </div>
  );
}

export function ModernMediaSlider({
  nickname,
  primaryPhotoUrl,
  mediaItems,
}: ModernMediaSliderProps) {
  const items: PublicPhoto[] =
    mediaItems.length > 0
      ? mediaItems
      : [
          {
            id: 'primary',
            photoUrl: primaryPhotoUrl || FALLBACK_ROSE_IMAGE,
            mediaType: 'image',
            isPrimary: true,
            approvalStatus: 'approved',
            displayOrder: 0,
          },
        ];

  const fallbackCoverUrl =
    items.find((i) => !isVideoItem(i))?.photoUrl || primaryPhotoUrl || undefined;

  const [index, setIndex] = useState(0);
  const [dragX, setDragX] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const pointerStartX = useRef<number | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
      else if (e.key === 'ArrowLeft' && items.length > 1) {
        setIndex((prev) => (prev - 1 + items.length) % items.length);
      } else if (e.key === 'ArrowRight' && items.length > 1) {
        setIndex((prev) => (prev + 1) % items.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxOpen, items.length]);

  const safeIndex = index < items.length ? index : 0;
  const current = items[safeIndex];
  const currentIsVideo = isVideoItem(current);

  const goPrev = () => {
    setIndex((prev) => (prev - 1 + items.length) % items.length);
  };

  const goNext = () => {
    setIndex((prev) => (prev + 1) % items.length);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (items.length <= 1 || currentIsVideo) return;
    pointerStartX.current = e.clientX;
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (pointerStartX.current === null) return;
    const delta = e.clientX - pointerStartX.current;
    setDragX(Math.max(-120, Math.min(120, delta)));
  };

  const onPointerUp = () => {
    if (pointerStartX.current === null) return;
    if (dragX <= -45) goNext();
    else if (dragX >= 45) goPrev();
    pointerStartX.current = null;
    setDragX(0);
  };

  const lightboxModal =
    mounted && lightboxOpen
      ? createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${nickname} media viewer`}
            data-protected-rose-stage="true"
            onContextMenu={(e) => e.preventDefault()}
            onClick={() => setLightboxOpen(false)}
            className="rose-protected-scope fixed inset-0 z-[95] flex h-[100dvh] max-h-[100dvh] w-[100vw] max-w-[100vw] select-none items-center justify-center overflow-hidden bg-black/90 p-3.5 backdrop-blur-xl sm:p-6"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              className="relative flex max-h-[84dvh] w-full max-w-[min(92vw,420px)] flex-col overflow-hidden rounded-3xl border border-[#FF85A2]/30 bg-[#140309]/95 p-2.5 shadow-[0_24px_70px_rgba(0,0,0,0.92)] sm:max-w-[480px] sm:p-3"
            >
              <div className="mb-2 flex shrink-0 items-center justify-between gap-2 px-1.5">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-white">{nickname}</p>
                  <p className="text-[10px] font-medium tabular-nums text-[#FDA4BA]">
                    {currentIsVideo ? 'Video' : 'Photo'} {safeIndex + 1} of {items.length}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setLightboxOpen(false)}
                  aria-label="Close viewer"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white transition hover:bg-[#E11D48]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-2xl bg-black/70">
                {currentIsVideo ? (
                  <ResilientVideoPlayer
                    src={current.photoUrl}
                    poster={current.posterUrl || fallbackCoverUrl}
                    className="max-h-[66dvh] w-full rounded-xl bg-black object-contain sm:max-h-[70dvh]"
                  />
                ) : (
                  <>
                    <ResilientImage
                      src={current.photoUrl}
                      alt={nickname}
                      eager
                      className="rose-media-armor max-h-[64dvh] w-auto max-w-full rounded-xl object-contain sm:max-h-[70dvh]"
                    />
                    <div aria-hidden="true" className="absolute inset-0 z-10 bg-transparent" />
                  </>
                )}

                {items.length > 1 && (
                  <>
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={goPrev}
                      aria-label="Previous media"
                      className="absolute left-2 top-1/2 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/30 bg-black/65 text-white backdrop-blur-md transition hover:bg-[#E11D48] active:scale-95"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={goNext}
                      aria-label="Next media"
                      className="absolute right-2 top-1/2 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/30 bg-black/65 text-white backdrop-blur-md transition hover:bg-[#E11D48] active:scale-95"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <div className="mx-auto min-w-0 w-full max-w-[300px] sm:max-w-[340px] lg:max-w-[360px]">
      <div className="velvet-card overflow-hidden rounded-3xl p-2 sm:rounded-[28px] sm:p-2.5">
        <div
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className="group relative h-[38dvh] max-h-[320px] min-h-[220px] w-full select-none overflow-hidden rounded-2xl bg-black/55 touch-pan-y sm:h-[44dvh] sm:max-h-[380px] sm:rounded-3xl"
        >
          {items.length > 1 && (
            <div className="absolute inset-x-3 top-2.5 z-20 flex gap-1.5">
              {items.map((m, idx) => (
                <button
                  key={m.id}
                  type="button"
                  aria-label={`Slide ${idx + 1}`}
                  onClick={() => setIndex(idx)}
                  className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/25 backdrop-blur-sm transition"
                >
                  <span
                    className={`block h-full rounded-full transition-all duration-300 ${
                      idx === safeIndex
                        ? 'w-full bg-gradient-to-r from-[#FDA4BA] to-[#F43F6E] shadow-[0_0_8px_#F43F6E]'
                        : idx < safeIndex
                          ? 'w-full bg-white/75'
                          : 'w-0'
                    }`}
                  />
                </button>
              ))}
            </div>
          )}

          <div className="absolute left-2.5 top-6 z-20 flex items-center gap-1.5">
            <span className="rounded-full border border-white/20 bg-black/60 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-white backdrop-blur-md">
              {safeIndex + 1} / {items.length}
            </span>
            {currentIsVideo && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#FF85A2]/50 bg-[#E11D48]/85 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-md">
                <Film className="h-3 w-3" />
                VIDEO
              </span>
            )}
          </div>

          <div
            className="relative h-full w-full transition-transform duration-200 ease-out"
            style={{ transform: `translate3d(${dragX * 0.45}px, 0, 0)` }}
          >
            {currentIsVideo ? (
              <ResilientVideoPlayer
                src={current.photoUrl}
                poster={current.posterUrl || fallbackCoverUrl}
                className="h-full w-full bg-black object-contain"
              />
            ) : (
              <div
                onClick={() => setLightboxOpen(true)}
                onContextMenu={(e) => e.preventDefault()}
                className="relative h-full w-full cursor-zoom-in select-none"
              >
                <ResilientImage
                  key={current.photoUrl}
                  src={current.photoUrl}
                  alt={`${nickname} slide ${safeIndex + 1}`}
                  eager
                  className="rose-media-armor h-full w-full object-cover object-top transition duration-500 group-hover:scale-[1.02]"
                />
                <div aria-hidden="true" className="absolute inset-0 z-10 bg-transparent" />
              </div>
            )}
          </div>

          {items.length > 1 && (
            <>
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  goPrev();
                }}
                aria-label="Previous media"
                className="absolute left-2 top-1/2 z-30 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/30 bg-black/60 text-white shadow-lg backdrop-blur-md transition hover:scale-105 hover:border-[#FDA4BA] hover:bg-[#E11D48] active:scale-95"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  goNext();
                }}
                aria-label="Next media"
                className="absolute right-2 top-1/2 z-30 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/30 bg-black/60 text-white shadow-lg backdrop-blur-md transition hover:scale-105 hover:border-[#FDA4BA] hover:bg-[#E11D48] active:scale-95"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </>
          )}

          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => setLightboxOpen(true)}
            className="absolute bottom-2.5 right-2.5 z-30 inline-flex items-center gap-1 rounded-full border border-white/20 bg-black/65 px-2.5 py-1 text-[10px] font-medium text-white backdrop-blur-md transition hover:bg-black/85"
          >
            <Expand className="h-3 w-3" />
            View
          </button>
        </div>

        {items.length > 1 && (
          <div className="mt-2 flex items-center justify-between gap-2 rounded-2xl border border-white/12 bg-black/25 px-2.5 py-1.5">
            <button
              type="button"
              onClick={goPrev}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-white/20 bg-black/35 px-2.5 py-1 text-[11px] font-semibold text-[#FFE4EC] transition hover:border-[#FDA4BA]/60 hover:bg-[#E11D48] hover:text-white active:scale-95"
            >
              <ChevronLeft className="h-3.5 w-3.5 shrink-0" />
              <span>Back</span>
            </button>
            <span className="shrink-0 whitespace-nowrap text-[11px] font-medium tabular-nums text-[#FFD4E0]/85">
              {safeIndex + 1} / {items.length}
            </span>
            <button
              type="button"
              onClick={goNext}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-white/20 bg-black/35 px-2.5 py-1 text-[11px] font-semibold text-[#FFE4EC] transition hover:border-[#FDA4BA]/60 hover:bg-[#E11D48] hover:text-white active:scale-95"
            >
              <span>Forward</span>
              <ChevronRight className="h-3.5 w-3.5 shrink-0" />
            </button>
          </div>
        )}

        {items.length > 1 && (
          <div className="mt-2 flex items-center gap-1.5 overflow-x-auto px-0.5 pb-0.5">
            {items.map((m, idx) => {
              const vid = isVideoItem(m);
              const active = idx === safeIndex;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setIndex(idx)}
                  className={`relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border-2 transition-all duration-200 ${
                    active
                      ? 'border-[#F43F6E] shadow-[0_0_12px_rgba(244,63,110,0.5)] opacity-100'
                      : 'border-white/15 opacity-65 hover:opacity-100'
                  }`}
                >
                  {vid ? (
                    m.posterUrl ? (
                      <div className="relative h-full w-full">
                        <ResilientImage
                          src={m.posterUrl}
                          alt=""
                          className="rose-media-armor h-full w-full object-cover"
                        />
                        <span className="absolute inset-0 flex items-center justify-center bg-black/35">
                          <Film className="h-3.5 w-3.5 text-white drop-shadow" />
                        </span>
                      </div>
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center bg-[#2A0612] text-[9px] font-semibold text-[#FDA4BA]">
                        <Film className="h-3.5 w-3.5 text-[#F43F6E]" />
                        <span>Clip</span>
                      </div>
                    )
                  ) : (
                    <ResilientImage
                      src={m.photoUrl}
                      alt=""
                      className="rose-media-armor h-full w-full object-cover object-top"
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {lightboxModal}
    </div>
  );
}
