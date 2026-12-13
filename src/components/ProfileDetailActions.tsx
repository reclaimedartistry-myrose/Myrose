'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { Ban, Flag, X } from '@/components/PremiumIcons';
import { ModernMediaSlider } from '@/components/ModernMediaSlider';
import { showActionToast } from '@/components/ActionToast';
import type { PublicPhoto } from '@/lib/types';

interface ProfileDetailClientProps {
  profileId: string;
  nickname: string;
  primaryPhotoUrl: string;
  galleryPhotos: PublicPhoto[];
  initiallyBlocked: boolean;
  isRosePeerView?: boolean;
}

export function ProfileGalleryAndSafety({
  profileId,
  nickname,
  primaryPhotoUrl,
  galleryPhotos,
  initiallyBlocked,
  isRosePeerView = false,
}: ProfileDetailClientProps) {
  const router = useRouter();
  const [reportOpen, setReportOpen] = useState(false);
  const [category, setCategory] = useState('Misleading photograph or information');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(initiallyBlocked);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleBlockToggle = async () => {
    const nextAction = blocked ? 'unblock' : 'block';
    const res = await fetch('/api/blocks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profileId, action: nextAction }),
    });
    if (res.ok) {
      setBlocked(!blocked);
      showActionToast({
        tone: nextAction === 'block' ? 'warning' : 'info',
        title: nextAction === 'block' ? `${nickname} hidden from your feed` : `${nickname} unblocked`,
      });
      if (nextAction === 'block') {
        router.push('/discover');
        router.refresh();
      }
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    const res = await fetch('/api/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        reportedProfileId: profileId,
        category,
        description,
      }),
    });
    const data = (await res.json()) as { ok?: boolean; message?: string; error?: string };
    setSubmitting(false);
    if (res.ok && data.ok) {
      setFeedback(data.message || 'Report submitted.');
      showActionToast({
        tone: 'success',
        title: 'Safety report submitted',
        detail: 'Our moderation team has been notified.',
      });
      setDescription('');
      setTimeout(() => setReportOpen(false), 1800);
    } else {
      setFeedback(data.error || 'Unable to submit report.');
    }
  };

  return (
    <div>
      {/* Modern Interactive Photo & Video Slider */}
      <ModernMediaSlider
        nickname={nickname}
        primaryPhotoUrl={primaryPhotoUrl}
        mediaItems={galleryPhotos}
      />

      {/* Discreet Moderation Row (Customers & Admin only — Roses do not contact or hide peers) */}
      {!isRosePeerView && (
        <div className="mx-auto mt-2.5 flex max-w-[300px] items-center justify-between gap-2 rounded-2xl border border-white/15 bg-black/25 px-3.5 py-2 text-xs sm:max-w-[340px] lg:max-w-[360px]">
          <button
            type="button"
            onClick={() => setReportOpen(true)}
            className="inline-flex items-center gap-1.5 font-medium text-[#FFD4E0]/80 hover:text-white"
          >
            <Flag className="h-3.5 w-3.5 text-[#F43F6E]" />
            Report Profile
          </button>

          <button
            type="button"
            onClick={handleBlockToggle}
            className="inline-flex items-center gap-1.5 font-medium text-[#FFD4E0]/80 hover:text-rose-300"
          >
            <Ban className="h-3.5 w-3.5" />
            {blocked ? 'Unblock' : 'Hide / Block'}
          </button>
        </div>
      )}

      {/* Velvet Report Modal */}
      {mounted &&
        reportOpen &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            onClick={() => setReportOpen(false)}
            className="fixed inset-0 z-[90] flex h-[100dvh] w-[100vw] items-center justify-center bg-black/82 p-4 backdrop-blur-md"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="velvet-stage max-h-[86dvh] w-full max-w-md overflow-y-auto rounded-3xl p-5 sm:p-6"
            >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-white">Report {nickname}</h3>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="rounded-full p-1.5 text-[#FFD4E0] hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitReport} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#FFD4E0]">Reason</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="input-rose text-xs"
                >
                  <option value="Misleading photograph or information">
                    Misleading photograph or information
                  </option>
                  <option value="Inappropriate or prohibited content">
                    Inappropriate or prohibited content
                  </option>
                  <option value="Suspected impersonation">Suspected impersonation</option>
                  <option value="Safety concern">Safety concern</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#FFD4E0]">
                  Details for Moderation Team
                </label>
                <textarea
                  rows={4}
                  required
                  minLength={10}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe your concern clearly..."
                  className="input-rose text-xs"
                />
              </div>

              {feedback && (
                <p className="rounded-xl border border-white/15 bg-black/30 p-3 text-xs text-white">
                  {feedback}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setReportOpen(false)}
                  className="btn-outline-rose text-xs"
                >
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="btn-burgundy text-xs">
                  {submitting ? 'Submitting...' : 'Submit Report'}
                </button>
              </div>
            </form>
          </div>
        </div>,
          document.body
        )}
    </div>
  );
}
