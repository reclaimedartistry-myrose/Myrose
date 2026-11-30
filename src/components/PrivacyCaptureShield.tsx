'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Clock } from '@/components/PremiumIcons';

interface PrivacyCaptureShieldProps {
  children: React.ReactNode;
  viewerEmail?: string | null;
  viewerId?: string | null;
}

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
  const graceUntilMsRef = useRef<number>(Date.now() + 1200);
  const nativePickerUntilRef = useRef<number>(0);
  const internalNavUntilRef = useRef<number>(0);

  const triggerCaptureViolation = useCallback(async () => {
    if (lockedOrProcessingRef.current) return;
    if (Date.now() < graceUntilMsRef.current) return;

    lockedOrProcessingRef.current = true;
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
        cache: 'no-store',
      });
      const data = (await res.json()) as {
        ok?: boolean;
        ignored?: boolean;
        action?: 'strike_1_deducted_30m' | 'revoked_and_logged_out';
        remainingSeconds?: number;
        redirectTo?: string;
      };

      if (data.ignored) {
        // Admin preview — release lock without penalty
        lockedOrProcessingRef.current = false;
        setLockedOut(false);
        setProcessingViolation(false);
        if (typeof document !== 'undefined') {
          document.documentElement.removeAttribute('data-privacy-shield');
        }
        return;
      }

      if (data.action === 'revoked_and_logged_out') {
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
  }, []);

  const handleAcknowledgeWarning = () => {
    // Give a 3-second grace window after unlocking so closing the capture app doesn't double-fire
    graceUntilMsRef.current = Date.now() + 3000;
    lockedOrProcessingRef.current = false;
    setLockedOut(false);
    if (typeof document !== 'undefined') {
      document.documentElement.removeAttribute('data-privacy-shield');
    }
    router.refresh();
  };

  useEffect(() => {
    // Track native <select> / date-time pickers & internal link clicks so normal UI never triggers a false penalty
    const handlePointerDownCapture = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (
        target.closest(
          'select, input[type="date"], input[type="time"], input[type="datetime-local"], input[type="file"]'
        )
      ) {
        nativePickerUntilRef.current = Date.now() + 4000;
      }
      const anchor = target.closest('a[href]');
      if (anchor) {
        internalNavUntilRef.current = Date.now() + 2500;
      }
    };

    const handleBeforeUnload = () => {
      internalNavUntilRef.current = Date.now() + 3000;
    };

    // 1. Block Browser / WebRTC Screen Recording (getDisplayMedia)
    let originalGetDisplayMedia: MediaDevices['getDisplayMedia'] | undefined;
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getDisplayMedia) {
      originalGetDisplayMedia = navigator.mediaDevices.getDisplayMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getDisplayMedia = async () => {
        void triggerCaptureViolation();
        throw new DOMException('Capture not permitted.', 'NotAllowedError');
      };
    }

    // 2. Detect External Capture Tools / Control Center / Quick Settings / Snipping Tool Overlay
    const shouldIgnoreFocusChange = () => {
      if (Date.now() < internalNavUntilRef.current) return true;
      if (Date.now() < nativePickerUntilRef.current) return true;
      const activeEl = document.activeElement as HTMLElement | null;
      if (
        activeEl &&
        (activeEl.tagName === 'SELECT' ||
          (activeEl.tagName === 'INPUT' &&
            ['date', 'time', 'datetime-local', 'file'].includes(
              (activeEl as HTMLInputElement).type
            )))
      ) {
        return true;
      }
      return false;
    };

    const handleWindowBlur = () => {
      if (shouldIgnoreFocusChange()) return;
      void triggerCaptureViolation();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        if (shouldIgnoreFocusChange()) return;
        void triggerCaptureViolation();
      }
    };

    // 3. Detect Screenshot, Screen-Recorder, Print, Save & Media-Inspector Shortcuts
    const handleKeyGuard = (e: KeyboardEvent) => {
      const key = (e.key || '').toLowerCase();
      const isPrintScreen =
        e.key === 'PrintScreen' || e.code === 'PrintScreen' || e.keyCode === 44;
      const isMacCapture =
        e.metaKey && e.shiftKey && ['3', '4', '5', '6', 's'].includes(key);
      const isWinCapture =
        (e.metaKey && e.altKey && key === 'r') ||
        (e.ctrlKey && e.shiftKey && key === 's');
      const isSaveOrPrint =
        (e.ctrlKey || e.metaKey) && ['p', 's', 'u'].includes(key);
      const isDevToolsShortcut =
        e.key === 'F12' ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && ['i', 'j', 'c'].includes(key)) ||
        (e.metaKey && e.altKey && ['i', 'j', 'c', 'u'].includes(key));

      if (isPrintScreen || isMacCapture || isWinCapture || isSaveOrPrint || isDevToolsShortcut) {
        e.preventDefault();
        e.stopPropagation();
        void triggerCaptureViolation();
      }
    };

    const handleBeforePrint = () => {
      void triggerCaptureViolation();
    };

    // 4. Silent Anti-Save / Anti-ContextMenu / Anti-Drag / Anti-PiP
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
      void triggerCaptureViolation();
    };

    window.addEventListener('pointerdown', handlePointerDownCapture, true);
    window.addEventListener('beforeunload', handleBeforeUnload, true);
    window.addEventListener('blur', handleWindowBlur, true);
    window.addEventListener('beforeprint', handleBeforePrint, true);
    document.addEventListener('visibilitychange', handleVisibilityChange, true);
    window.addEventListener('keydown', handleKeyGuard, true);
    window.addEventListener('keyup', handleKeyGuard, true);
    document.addEventListener('contextmenu', handleContextMenu, true);
    document.addEventListener('dragstart', handleDragStart, true);
    document.addEventListener('copy', handleCopyOrCut, true);
    document.addEventListener('cut', handleCopyOrCut, true);
    document.addEventListener('enterpictureinpicture', handleEnterPiP, true);

    return () => {
      if (originalGetDisplayMedia && navigator.mediaDevices) {
        navigator.mediaDevices.getDisplayMedia = originalGetDisplayMedia;
      }
      document.documentElement.removeAttribute('data-privacy-shield');
      window.removeEventListener('pointerdown', handlePointerDownCapture, true);
      window.removeEventListener('beforeunload', handleBeforeUnload, true);
      window.removeEventListener('blur', handleWindowBlur, true);
      window.removeEventListener('beforeprint', handleBeforePrint, true);
      document.removeEventListener('visibilitychange', handleVisibilityChange, true);
      window.removeEventListener('keydown', handleKeyGuard, true);
      window.removeEventListener('keyup', handleKeyGuard, true);
      document.removeEventListener('contextmenu', handleContextMenu, true);
      document.removeEventListener('dragstart', handleDragStart, true);
      document.removeEventListener('copy', handleCopyOrCut, true);
      document.removeEventListener('cut', handleCopyOrCut, true);
      document.removeEventListener('enterpictureinpicture', handleEnterPiP, true);
    };
  }, [triggerCaptureViolation]);

  return (
    <div className="rose-protected-scope relative">
      {/* Clean Unannounced Content Stage — Zero Watermarks, Zero Protection Labels */}
      <div data-protected-rose-stage="" className="relative">
        {children}
      </div>

      {/* Full-Screen Lockout & Fair Warning Modal (Shown ONLY When a Capture Tool Is Opened) */}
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
            A capture or recording tool was detected.{' '}
            <strong className="text-white">30 minutes</strong> have been removed from your 24-hour
            access pass.
          </p>
          <p className="mt-2 rounded-2xl border border-rose-400/30 bg-rose-950/50 px-3.5 py-2.5 text-[11px] leading-relaxed text-rose-100">
            <strong>Final Warning:</strong> If you try this again, you will be{' '}
            <strong>logged out immediately</strong> and your access will be{' '}
            <strong>revoked until you pay again</strong>.
          </p>

          {remainingSeconds !== null && (
            <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/45 px-3.5 py-1 text-[11px] font-semibold text-[#FFD4E0]">
              <Clock className="h-3.5 w-3.5 text-[#F43F6E]" />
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
