'use client';

import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Expand, Film, X } from '@/components/PremiumIcons';
import type { PublicPhoto } from '@/lib/types';

interface ModernMediaSliderProps {
  nickname: string;
  primaryPhotoUrl: string;
  mediaItems: PublicPhoto[];
}

function isVideoItem(item: PublicPhoto): boolean {
  if (item.mediaType === 'video') return true;
  return /\.(mp4|webm|mov|ogv)(\?|$)/i.test(item.photoUrl);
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
            photoUrl: primaryPhotoUrl,
            mediaType: 'image',
            isPrimary: true,
            approvalStatus: 'approved',
            displayOrder: 0,
          },
        ];

  const [index, setIndex] = useState(0);
  const [dragX, setDragX] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const pointerStartX = useRef<number | null>(null);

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

  return (
    <div className="min-w-0 max-w-full">
      <div className="velvet-card overflow-hidden rounded-[28px] p-2.5">
        {/* Main Modern Slide Stage */}
        <div
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className="group relative aspect-[4/5] w-full select-none overflow-hidden rounded-3xl bg-black/50 touch-pan-y"
        >
          {/* Top Story-Style Segmented Progress Bars */}
          {items.length > 1 && (
            <div className="absolute inset-x-3 top-3 z-20 flex gap-1.5">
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

          {/* Counter + Video Pill */}
          <div className="absolute left-3 top-7 z-20 flex items-center gap-1.5">
            <span className="rounded-full border border-white/20 bg-black/55 px-2.5 py-0.5 text-[10px] font-semibold tabular-nums text-white backdrop-blur-md">
              {safeIndex + 1} / {items.length}
            </span>
            {currentIsVideo && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#FF85A2]/50 bg-[#E11D48]/85 px-2.5 py-0.5 text-[10px] font-semibold text-white backdrop-blur-md">
                <Film className="h-3 w-3" />
                VIDEO
              </span>
            )}
          </div>

          {/* Slide Media — Armored against Save / Download / PiP / Long-Press */}
          <div
            className="relative h-full w-full transition-transform duration-200 ease-out"
            style={{ transform: `translate3d(${dragX * 0.45}px, 0, 0)` }}
          >
            {currentIsVideo ? (
              <video
                key={current.photoUrl}
                src={current.photoUrl}
                controls
                playsInline
                preload="metadata"
                controlsList="nodownload noplaybackrate noremoteplayback"
                disablePictureInPicture
                disableRemotePlayback
                onContextMenu={(e) => e.preventDefault()}
                className="h-full w-full bg-black object-cover"
              />
            ) : (
              <div
                onClick={() => setLightboxOpen(true)}
                onContextMenu={(e) => e.preventDefault()}
                className="relative h-full w-full cursor-zoom-in select-none"
              >
                <img
                  key={current.photoUrl}
                  src={current.photoUrl}
                  alt={`${nickname} slide ${safeIndex + 1}`}
                  draggable={false}
                  className="rose-media-armor h-full w-full object-cover transition duration-500 group-hover:scale-[1.02]"
                />
                {/* Transparent Anti-Save Touch Shield */}
                <div aria-hidden="true" className="absolute inset-0 z-10 bg-transparent" />
              </div>
            )}
          </div>

          {/* Sleek Frosted Prev / Next Slider Controls */}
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
                className="absolute left-2.5 top-1/2 z-30 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/30 bg-black/60 text-white shadow-lg backdrop-blur-md transition hover:scale-110 hover:border-[#FDA4BA] hover:bg-[#E11D48] active:scale-95"
              >
                <ChevronLeft className="h-4.5 w-4.5" />
              </button>

              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  goNext();
                }}
                aria-label="Next media"
                className="absolute right-2.5 top-1/2 z-30 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/30 bg-black/60 text-white shadow-lg backdrop-blur-md transition hover:scale-110 hover:border-[#FDA4BA] hover:bg-[#E11D48] active:scale-95"
              >
                <ChevronRight className="h-4.5 w-4.5" />
              </button>
            </>
          )}

          {!currentIsVideo && (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => setLightboxOpen(true)}
              className="absolute bottom-3 right-3 z-30 inline-flex items-center gap-1 rounded-full border border-white/20 bg-black/60 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-md transition hover:bg-black/80"
            >
              <Expand className="h-3 w-3" />
              Enlarge
            </button>
          )}
        </div>

        {/* Bottom Back / Forward Navigation Bar */}
        {items.length > 1 && (
          <div className="mt-2.5 flex items-center justify-between gap-2 rounded-2xl border border-white/12 bg-black/25 px-2.5 py-1.5 sm:px-3">
            <button
              type="button"
              onClick={goPrev}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-white/20 bg-black/35 px-2.5 py-1 text-[11px] font-semibold text-[#FFE4EC] transition hover:border-[#FDA4BA]/60 hover:bg-[#E11D48] hover:text-white active:scale-95 sm:px-3"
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
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-white/20 bg-black/35 px-2.5 py-1 text-[11px] font-semibold text-[#FFE4EC] transition hover:border-[#FDA4BA]/60 hover:bg-[#E11D48] hover:text-white active:scale-95 sm:px-3"
            >
              <span>Forward</span>
              <ChevronRight className="h-3.5 w-3.5 shrink-0" />
            </button>
          </div>
        )}

        {/* Modern Thumbnail Filmstrip */}
        {items.length > 1 && (
          <div className="mt-2.5 flex items-center gap-2 overflow-x-auto px-0.5 pb-1">
            {items.map((m, idx) => {
              const vid = isVideoItem(m);
              const active = idx === safeIndex;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setIndex(idx)}
                  className={`relative h-14 w-14 shrink-0 overflow-hidden rounded-2xl border-2 transition-all duration-200 ${
                    active
                      ? 'scale-105 border-[#F43F6E] shadow-[0_0_14px_rgba(244,63,110,0.55)] opacity-100'
                      : 'border-white/15 opacity-65 hover:opacity-100'
                  }`}
                >
                  {vid ? (
                    <div className="flex h-full w-full flex-col items-center justify-center bg-[#2A0612] text-[9px] font-semibold text-[#FDA4BA]">
                      <Film className="h-4 w-4 text-[#F43F6E]" />
                      <span>Clip</span>
                    </div>
                  ) : (
                    <img
                      src={m.photoUrl}
                      alt=""
                      draggable={false}
                      className="rose-media-armor h-full w-full object-cover"
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Fullscreen Lightbox for Images — Protected against Save / Long-Press */}
      {lightboxOpen && !currentIsVideo && (
        <div
          role="dialog"
          aria-modal="true"
          onContextMenu={(e) => e.preventDefault()}
          className="fixed inset-0 z-[90] flex select-none items-center justify-center bg-black/92 p-4 backdrop-blur-md"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Close fullscreen image"
            className="absolute right-4 top-4 z-20 rounded-full border border-white/25 bg-white/10 p-2.5 text-white hover:bg-white/20"
          >
            <X className="h-5 w-5" />
          </button>
          <div onClick={(e) => e.stopPropagation()} className="relative">
            <img
              src={current.photoUrl}
              alt={nickname}
              draggable={false}
              className="rose-media-armor max-h-[88dvh] max-w-full rounded-2xl object-contain shadow-2xl"
            />
            <div aria-hidden="true" className="absolute inset-0 z-10 bg-transparent" />
          </div>
        </div>
      )}
    </div>
  );
}
