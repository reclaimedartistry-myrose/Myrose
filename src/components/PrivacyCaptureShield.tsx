'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Clock } from '@/components/PremiumIcons';

interface PrivacyCaptureShieldProps {
  children: React.ReactNode;
  viewerEmail?: string | null;
  viewerId?: string | null;
}

export type VerifiedCaptureSignal =
  | 'display_media_recording'
  | 'media_stream_capture'
  | 'os_printscreen_capture'
  | 'macos_screen_capture_tool'
  | 'windows_snipping_or_gamebar_recorder'
  | 'native_screen_capture_event';

const ACK_STORAGE_KEY = 'myrose_strike1_ack_v2';

function formatRemainingDuration(seconds: number | null): string {
  if (seconds === null || seconds <= 0) return 'Updated';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (hrs > 0) return `${hrs}h ${mins}m remaining`;
  return `${mins}m remaining`;
}

export function PrivacyCaptureShield({ children }: PrivacyCaptureShieldProps) {
  const router = useRouter();
  const [lockedOut, setLockedOut] = useState(false);
  const [processingViolation, setProcessingViolation] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);

  const lockedOrProcessingRef = useRef(false);
  const cooldownUntilMsRef = useRef<number>(0);
  const acknowledgedStrikeOneRef = useRef<boolean>(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(ACK_STORAGE_KEY) === '1') {
        acknowledgedStrikeOneRef.current = true;
      }
    } catch {}
  }, []);

  /**
   * Called ONLY on 100% verified screen-recording or OS capture-tool invocations.
   * Ordinary focus changes, tab switching, address-bar taps, phone lock, notifications,
   * or incoming calls NEVER call this function.
   */
  const triggerVerifiedCaptureViolation = useCallback(
    async (signal: VerifiedCaptureSignal) => {
      if (lockedOrProcessingRef.current) return;
      if (Date.now() < cooldownUntilMsRef.current) return;

      lockedOrProcessingRef.current = true;
      cooldownUntilMsRef.current = Date.now() + 8_500;

      if (typeof document !== 'undefined') {
        document.documentElement.setAttribute('data-privacy-shield', 'locked');
      }
      setLockedOut(true);
      setProcessingViolation(true);

      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        navigator.clipboard.writeText('').catch(() => {});
      }

      try {
        const res = await fetch('/api/security/capture-violation', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
          body: JSON.stringify({
            confirmedCapture: true,
            signal,
            acknowledgedStrikeOne: acknowledgedStrikeOneRef.current,
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          ignored?: boolean;
          action?: 'strike_1_deducted_30m' | 'revoked_and_logged_out';
          remainingSeconds?: number;
          redirectTo?: string;
        };

        if (data.ignored) {
          lockedOrProcessingRef.current = false;
          setLockedOut(false);
          setProcessingViolation(false);
          if (typeof document !== 'undefined') {
            document.documentElement.removeAttribute('data-privacy-shield');
          }
          return;
        }

        if (data.action === 'revoked_and_logged_out') {
          try {
            sessionStorage.removeItem(ACK_STORAGE_KEY);
          } catch {}
          window.location.replace(data.redirectTo || '/login?violation=revoked');
          return;
        }

        if (typeof data.remainingSeconds === 'number') {
          setRemainingSeconds(data.remainingSeconds);
        }
        setProcessingViolation(false);
      } catch {
        setProcessingViolation(false);
      }
    },
    []
  );

  const handleAcknowledgeWarning = () => {
    acknowledgedStrikeOneRef.current = true;
    try {
      sessionStorage.setItem(ACK_STORAGE_KEY, '1');
    } catch {}
    // 8.5s cooldown so closing the capture tool does not double-trigger
    cooldownUntilMsRef.current = Date.now() + 8_500;
    lockedOrProcessingRef.current = false;
    setLockedOut(false);
    if (typeof document !== 'undefined') {
      document.documentElement.removeAttribute('data-privacy-shield');
    }
    router.refresh();
  };

  useEffect(() => {
    const ua =
      typeof navigator !== 'undefined'
        ? `${navigator.platform || ''} ${navigator.userAgent || ''}`
        : '';
    const isApplePlatform = /Mac|iPhone|iPad|iPod/i.test(ua);
    const isWindowsPlatform = /Win/i.test(ua);

    // 1. 100% Verified Browser / WebRTC Screen Recording (getDisplayMedia)
    let originalGetDisplayMedia: MediaDevices['getDisplayMedia'] | undefined;
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getDisplayMedia) {
      originalGetDisplayMedia = navigator.mediaDevices.getDisplayMedia.bind(
        navigator.mediaDevices
      );
      navigator.mediaDevices.getDisplayMedia = async () => {
        void triggerVerifiedCaptureViolation('display_media_recording');
        throw new DOMException('Capture not permitted.', 'NotAllowedError');
      };
    }

    // 2. 100% Verified Protected Video / Canvas Stream Capture (captureStream)
    const mediaProto =
      typeof HTMLMediaElement !== 'undefined'
        ? (HTMLMediaElement.prototype as HTMLMediaElement & {
            captureStream?: () => MediaStream;
          })
        : null;
    const originalMediaCaptureStream = mediaProto?.captureStream;
    if (mediaProto && typeof originalMediaCaptureStream === 'function') {
      mediaProto.captureStream = function patchedCaptureStream() {
        void triggerVerifiedCaptureViolation('media_stream_capture');
        throw new DOMException('Stream capture not permitted.', 'NotAllowedError');
      };
    }

    // 3. 100% Verified OS Screenshot & Screen-Recorder Shortcuts ONLY
    const handleVerifiedKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const key = (e.key || '').toLowerCase();

      // PrintScreen hardware key
      if (e.key === 'PrintScreen' || e.code === 'PrintScreen' || e.keyCode === 44) {
        e.preventDefault();
        e.stopPropagation();
        void triggerVerifiedCaptureViolation('os_printscreen_capture');
        return;
      }

      // macOS Screen Capture & Screen Recording Toolbar (Cmd + Shift + 3 / 4 / 5 / 6)
      if (
        isApplePlatform &&
        e.metaKey &&
        e.shiftKey &&
        !e.ctrlKey &&
        !e.altKey &&
        ['3', '4', '5', '6'].includes(key)
      ) {
        e.preventDefault();
        e.stopPropagation();
        void triggerVerifiedCaptureViolation('macos_screen_capture_tool');
        return;
      }

      // Windows Snipping Tool (Win + Shift + S) & Xbox Game Bar Screen Recorder (Win + Alt + R)
      if (
        isWindowsPlatform &&
        e.metaKey &&
        !e.ctrlKey &&
        ((e.shiftKey && !e.altKey && key === 's') ||
          (e.altKey && !e.shiftKey && key === 'r'))
      ) {
        e.preventDefault();
        e.stopPropagation();
        void triggerVerifiedCaptureViolation('windows_snipping_or_gamebar_recorder');
        return;
      }

      // Silently prevent Ctrl/Cmd+S and Ctrl/Cmd+P without falsely revoking the user's pass
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (key === 's' || key === 'p')) {
        e.preventDefault();
      }
    };

    // Windows OS intercepts PrintScreen keydown and delivers PrintScreen to the browser on keyup
    const handleVerifiedPrintScreenKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'PrintScreen' || e.code === 'PrintScreen' || e.keyCode === 44) {
        e.preventDefault();
        e.stopPropagation();
        void triggerVerifiedCaptureViolation('os_printscreen_capture');
      }
    };

    // 4. Native OS / Mobile WebView Screen-Recording & Screenshot Events (where dispatched by host OS)
    const handleNativeScreenCaptureEvent = () => {
      void triggerVerifiedCaptureViolation('native_screen_capture_event');
    };

    // 5. Silent Non-Punitive Media Protections (No pass deduction for ordinary browsing!)
    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    const handleDragStart = (e: DragEvent) => {
      e.preventDefault();
    };

    const handleCopyOrCut = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA'].includes(target.tagName)) return;
      e.preventDefault();
    };

    const handleEnterPiP = (e: Event) => {
      e.preventDefault();
      const vid = e.target as HTMLVideoElement | null;
      if (vid && typeof vid.pause === 'function') vid.pause();
      if (document.pictureInPictureElement && document.exitPictureInPicture) {
        document.exitPictureInPicture().catch(() => {});
      }
    };

    window.addEventListener('keydown', handleVerifiedKeyDown, true);
    window.addEventListener('keyup', handleVerifiedPrintScreenKeyUp, true);
    window.addEventListener('screenrecord', handleNativeScreenCaptureEvent, true);
    window.addEventListener('userDidTakeScreenshot', handleNativeScreenCaptureEvent, true);
    document.addEventListener('contextmenu', handleContextMenu, true);
    document.addEventListener('dragstart', handleDragStart, true);
    document.addEventListener('copy', handleCopyOrCut, true);
    document.addEventListener('cut', handleCopyOrCut, true);
    document.addEventListener('enterpictureinpicture', handleEnterPiP, true);

    return () => {
      if (originalGetDisplayMedia && navigator.mediaDevices) {
        navigator.mediaDevices.getDisplayMedia = originalGetDisplayMedia;
      }
      if (mediaProto && originalMediaCaptureStream) {
        mediaProto.captureStream = originalMediaCaptureStream;
      }
      document.documentElement.removeAttribute('data-privacy-shield');
      window.removeEventListener('keydown', handleVerifiedKeyDown, true);
      window.removeEventListener('keyup', handleVerifiedPrintScreenKeyUp, true);
      window.removeEventListener('screenrecord', handleNativeScreenCaptureEvent, true);
      window.removeEventListener('userDidTakeScreenshot', handleNativeScreenCaptureEvent, true);
      document.removeEventListener('contextmenu', handleContextMenu, true);
      document.removeEventListener('dragstart', handleDragStart, true);
      document.removeEventListener('copy', handleCopyOrCut, true);
      document.removeEventListener('cut', handleCopyOrCut, true);
      document.removeEventListener('enterpictureinpicture', handleEnterPiP, true);
    };
  }, [triggerVerifiedCaptureViolation]);

  return (
    <div className="rose-protected-scope relative">
      {/* Clean Unannounced Content Stage — Zero Watermarks, Zero Protection Labels */}
      <div data-protected-rose-stage="" className="relative">
        {children}
      </div>

      {/* Full-Screen Lockout & Fair Warning Modal (Shown ONLY on 100% Confirmed Capture/Recording Tool) */}
      <div
        data-privacy-blackout-veil=""
        aria-live="assertive"
        className={`fixed inset-0 z-[999] flex flex-col items-center justify-center bg-black px-6 text-center transition-none ${
          lockedOut
            ? 'pointer-events-auto visible opacity-100'
            : 'pointer-events-none invisible opacity-0'
        }`}
      >
        <div className="max-w-sm rounded-3xl border border-[#F43F6E]/45 bg-[#130308] p-6 shadow-[0_0_60px_rgba(225,29,72,0.35)]">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-amber-400/40 bg-amber-500/15 text-amber-300">
            <AlertTriangle className="h-7 w-7" />
          </div>

          <p className="mt-4 text-[10px] font-bold uppercase tracking-[0.18em] text-amber-300">
            FAIR WARNING • STRIKE 1 OF 2
          </p>
          <h2 className="mt-1.5 text-lg font-bold text-white">
            Locked Out — 30 Minutes Deducted
          </h2>
          <p className="mt-2.5 text-xs leading-relaxed text-[#FFE4EC]/85">
            A screen-recording or capture tool was opened.{' '}
            <strong className="text-white">30 minutes</strong> have been deducted from your 24-hour
            access pass.
          </p>
          <p className="mt-2 rounded-2xl border border-rose-400/30 bg-rose-950/50 px-3.5 py-2.5 text-[11px] leading-relaxed text-rose-100">
            <strong>Final Warning:</strong> If you open a screen-recording or capture tool again,
            you will be <strong>logged out immediately</strong> and your access pass will be{' '}
            <strong>revoked until you pay again</strong>.
          </p>

          {remainingSeconds !== null && (
            <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/45 px-3.5 py-1 text-[11px] font-semibold text-[#FFD4E0]">
              <Clock className="h-3.5 w-3.5 shrink-0 text-[#F43F6E]" />
              <span>{formatRemainingDuration(remainingSeconds)}</span>
            </div>
          )}

          <button
            type="button"
            disabled={processingViolation}
            onClick={handleAcknowledgeWarning}
            className="btn-burgundy mt-5 w-full py-3 text-xs font-semibold"
          >
            {processingViolation ? 'Applying 30m Deduction...' : 'I Understand — Unlock Screen'}
          </button>
        </div>
      </div>
    </div>
  );
}
