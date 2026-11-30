'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EyeOff, Lock, ShieldAlert } from '@/components/PremiumIcons';

interface PrivacyCaptureShieldProps {
  children: React.ReactNode;
  viewerEmail?: string | null;
  viewerId?: string | null;
}

function buildForensicTag(viewerId?: string | null, viewerEmail?: string | null): string {
  const cleanId = (viewerId || 'verified-pass').replace(/[^a-zA-Z0-9]/g, '').slice(-6).toUpperCase();
  let maskedEmail = '18+ PASS';
  if (viewerEmail && viewerEmail.includes('@')) {
    const [local, domain] = viewerEmail.split('@');
    maskedEmail = `${local.slice(0, 2)}***@${domain}`;
  }
  return `MY ROSE PROTECTED • ${cleanId} • ${maskedEmail}`;
}

export function PrivacyCaptureShield({
  children,
  viewerEmail,
  viewerId,
}: PrivacyCaptureShieldProps) {
  const [explicitAlertReason, setExplicitAlertReason] = useState<string | null>(null);
  const [blurShieldActive, setBlurShieldActive] = useState(false);
  const resumeTimerRef = useRef<number | null>(null);
  const explicitLockRef = useRef(false);

  const forensicTag = useMemo(
    () => buildForensicTag(viewerId, viewerEmail),
    [viewerId, viewerEmail]
  );

  const engageSynchronousBlackout = useCallback((reason?: string) => {
    if (resumeTimerRef.current) {
      window.clearTimeout(resumeTimerRef.current);
      resumeTimerRef.current = null;
    }
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-privacy-shield', 'locked');
    }
    setBlurShieldActive(true);
    if (reason) {
      explicitLockRef.current = true;
      setExplicitAlertReason(reason);
      // Best-effort clipboard scrub to prevent PrintScreen / Snipping clipboard paste
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        navigator.clipboard
          .writeText('Protected MY ROSE member content — screenshots & recordings are prohibited.')
          .catch(() => {});
      }
    }
  }, []);

  const releaseAutoBlurBlackout = useCallback(() => {
    if (explicitLockRef.current) return;
    if (resumeTimerRef.current) {
      window.clearTimeout(resumeTimerRef.current);
    }
    resumeTimerRef.current = window.setTimeout(() => {
      if (
        typeof document !== 'undefined' &&
        document.visibilityState === 'visible' &&
        document.hasFocus() &&
        !explicitLockRef.current
      ) {
        document.documentElement.removeAttribute('data-privacy-shield');
        setBlurShieldActive(false);
      }
    }, 220);
  }, []);

  const handleAcknowledgeExplicitLock = () => {
    explicitLockRef.current = false;
    setExplicitAlertReason(null);
    setBlurShieldActive(false);
    if (typeof document !== 'undefined') {
      document.documentElement.removeAttribute('data-privacy-shield');
    }
  };

  useEffect(() => {
    // 1. Block WebRTC / Browser Tab & Screen Recording (getDisplayMedia)
    let originalGetDisplayMedia: MediaDevices['getDisplayMedia'] | undefined;
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getDisplayMedia) {
      originalGetDisplayMedia = navigator.mediaDevices.getDisplayMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getDisplayMedia = async () => {
        engageSynchronousBlackout(
          'Screen recording / screen sharing was detected and immediately blocked.'
        );
        throw new DOMException(
          'Screen recording of MY ROSE members is strictly prohibited.',
          'NotAllowedError'
        );
      };
    }

    // 2. Intercept OS focus loss, Control Center / Notification Shade pull-down, Snipping Tool & App Switcher
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        engageSynchronousBlackout();
      } else {
        releaseAutoBlurBlackout();
      }
    };

    const handleWindowBlur = () => {
      engageSynchronousBlackout();
    };

    const handleWindowFocus = () => {
      releaseAutoBlurBlackout();
    };

    // 3. Intercept Screenshot, Screen-Recording, Save, Print & Media-Scraping Shortcuts
    const handleKeyGuard = (e: KeyboardEvent) => {
      const key = (e.key || '').toLowerCase();
      const isPrintScreen =
        e.key === 'PrintScreen' || e.code === 'PrintScreen' || e.keyCode === 44;

      // macOS Cmd+Shift+3 / 4 / 5 / 6 (Screenshot & Screen Recording HUD)
      const isMacCapture =
        e.metaKey && e.shiftKey && ['3', '4', '5', '6', 's'].includes(key);

      // Windows Snipping Tool (Win+Shift+S) or Xbox Game Bar Recorder (Win+Alt+R)
      const isWinCapture =
        (e.metaKey && e.altKey && key === 'r') ||
        (e.ctrlKey && e.shiftKey && key === 's');

      // Print / Save Webpage / View Source / DevTools Inspection
      const isSaveOrPrint =
        (e.ctrlKey || e.metaKey) && ['p', 's', 'u'].includes(key);
      const isDevToolsShortcut =
        e.key === 'F12' ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && ['i', 'j', 'c'].includes(key)) ||
        (e.metaKey && e.altKey && ['i', 'j', 'c', 'u'].includes(key));

      if (isPrintScreen || isMacCapture || isWinCapture) {
        e.preventDefault();
        e.stopPropagation();
        engageSynchronousBlackout(
          'Screenshot or screen-recording shortcut detected. Member photos and profiles are strictly protected.'
        );
        return;
      }

      if (isSaveOrPrint || isDevToolsShortcut) {
        e.preventDefault();
        e.stopPropagation();
        engageSynchronousBlackout(
          'Saving, printing, or inspecting protected Rose profiles and media is disabled.'
        );
      }
    };

    // 4. Block Right-Click, Long-Press Image Save Sheet, Drag-Out & Clipboard Copy
    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    const handleDragStart = (e: DragEvent) => {
      e.preventDefault();
    };

    const handleCopyOrCut = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA'].includes(target.tagName)) {
        return;
      }
      e.preventDefault();
    };

    // 5. Block Video Picture-in-Picture Popout
    const handleEnterPiP = (e: Event) => {
      e.preventDefault();
      const vid = e.target as HTMLVideoElement | null;
      if (vid && typeof vid.pause === 'function') {
        vid.pause();
      }
      if (document.pictureInPictureElement && document.exitPictureInPicture) {
        document.exitPictureInPicture().catch(() => {});
      }
      engageSynchronousBlackout('Picture-in-Picture video extraction is disabled.');
    };

    window.addEventListener('blur', handleWindowBlur, true);
    window.addEventListener('focus', handleWindowFocus, true);
    window.addEventListener('pagehide', handleWindowBlur, true);
    document.addEventListener('visibilitychange', handleVisibilityChange, true);
    window.addEventListener('keydown', handleKeyGuard, true);
    window.addEventListener('keyup', handleKeyGuard, true);
    document.addEventListener('contextmenu', handleContextMenu, true);
    document.addEventListener('dragstart', handleDragStart, true);
    document.addEventListener('copy', handleCopyOrCut, true);
    document.addEventListener('cut', handleCopyOrCut, true);
    document.addEventListener('enterpictureinpicture', handleEnterPiP, true);

    return () => {
      if (resumeTimerRef.current) {
        window.clearTimeout(resumeTimerRef.current);
      }
      if (originalGetDisplayMedia && navigator.mediaDevices) {
        navigator.mediaDevices.getDisplayMedia = originalGetDisplayMedia;
      }
      document.documentElement.removeAttribute('data-privacy-shield');
      window.removeEventListener('blur', handleWindowBlur, true);
      window.removeEventListener('focus', handleWindowFocus, true);
      window.removeEventListener('pagehide', handleWindowBlur, true);
      document.removeEventListener('visibilitychange', handleVisibilityChange, true);
      window.removeEventListener('keydown', handleKeyGuard, true);
      window.removeEventListener('keyup', handleKeyGuard, true);
      document.removeEventListener('contextmenu', handleContextMenu, true);
      document.removeEventListener('dragstart', handleDragStart, true);
      document.removeEventListener('copy', handleCopyOrCut, true);
      document.removeEventListener('cut', handleCopyOrCut, true);
      document.removeEventListener('enterpictureinpicture', handleEnterPiP, true);
    };
  }, [engageSynchronousBlackout, releaseAutoBlurBlackout]);

  return (
    <div className="rose-protected-scope relative">
      {/* Protected Member Content Stage */}
      <div data-protected-rose-stage="" className="relative">
        {/* Discreet Top Security Indicator */}
        <div className="mx-auto flex max-w-4xl items-center justify-center px-4 pt-1">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FF85A2]/22 bg-black/45 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#FFD4E0]/85 backdrop-blur-md">
            <Lock className="h-3 w-3 text-[#F43F6E]" />
            Anti-Screenshot &amp; Anti-Recording Shield Active
          </span>
        </div>

        {children}

        {/* Subtle Forensic Session Watermark Layer (Deters External Camera Recording) */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[35] overflow-hidden opacity-[0.045] select-none"
        >
          <div className="grid h-full w-full -rotate-12 grid-cols-2 place-items-center gap-12 p-6 sm:grid-cols-3">
            {Array.from({ length: 9 }).map((_, idx) => (
              <span
                key={idx}
                className="whitespace-nowrap font-mono text-[10px] font-bold tracking-[0.18em] text-white"
              >
                {forensicTag}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Zero-Latency Full-Screen Pure Black Anti-Capture Veil */}
      <div
        data-privacy-blackout-veil=""
        aria-live="assertive"
        className={`fixed inset-0 z-[999] flex flex-col items-center justify-center bg-black px-6 text-center transition-none ${
          blurShieldActive || explicitAlertReason
            ? 'pointer-events-auto visible opacity-100'
            : 'pointer-events-none invisible opacity-0'
        }`}
      >
        <div className="max-w-sm rounded-3xl border border-[#F43F6E]/45 bg-[#120308] p-6 shadow-[0_0_60px_rgba(225,29,72,0.35)]">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#FF85A2]/40 bg-[#E11D48]/20 text-[#FDA4BA]">
            {explicitAlertReason ? (
              <ShieldAlert className="h-7 w-7 text-[#F43F6E]" />
            ) : (
              <EyeOff className="h-7 w-7 text-[#FDA4BA]" />
            )}
          </div>

          <p className="mt-4 text-[10px] font-bold uppercase tracking-[0.18em] text-[#FDA4BA]">
            MY ROSE PRIVACY SHIELD
          </p>
          <h2 className="mt-1.5 text-lg font-bold text-white">
            {explicitAlertReason
              ? 'Screen Capture & Recording Blocked'
              : 'Protected Member Screen Hidden'}
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-[#FFE4EC]/80">
            {explicitAlertReason ||
              'For the 100% privacy and safety of our Roses, member photos, videos, and profiles are automatically blacked out whenever the screen loses focus or a capture tool opens.'}
          </p>

          {explicitAlertReason ? (
            <button
              type="button"
              onClick={handleAcknowledgeExplicitLock}
              className="btn-burgundy mt-5 w-full py-3 text-xs font-semibold"
            >
              I Understand — Resume Private View
            </button>
          ) : (
            <button
              type="button"
              onClick={handleAcknowledgeExplicitLock}
              className="btn-outline-rose mt-5 w-full py-2.5 text-xs font-semibold"
            >
              Tap to Return to MY ROSE
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
