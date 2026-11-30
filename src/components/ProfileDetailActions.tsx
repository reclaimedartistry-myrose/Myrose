'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Ban, Expand, Flag, X } from 'lucide-react';
import type { PublicPhoto } from '@/lib/types';

interface ProfileDetailClientProps {
  profileId: string;
  nickname: string;
  primaryPhotoUrl: string;
  galleryPhotos: PublicPhoto[];
  initiallyBlocked: boolean;
}

export function ProfileGalleryAndSafety({
  profileId,
  nickname,
  primaryPhotoUrl,
  galleryPhotos,
  initiallyBlocked,
}: ProfileDetailClientProps) {
  const router = useRouter();
  const photos =
    galleryPhotos.length > 0
      ? galleryPhotos
      : [
          {
            id: 'primary',
            photoUrl: primaryPhotoUrl,
            isPrimary: true,
            approvalStatus: 'approved' as const,
            displayOrder: 0,
          },
        ];

  const [activePhoto, setActivePhoto] = useState(photos[0].photoUrl);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const [reportOpen, setReportOpen] = useState(false);
  const [category, setCategory] = useState('Misleading photograph or information');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(initiallyBlocked);

  const handleBlockToggle = async () => {
    const nextAction = blocked ? 'unblock' : 'block';
    const res = await fetch('/api/blocks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profileId, action: nextAction }),
    });
    if (res.ok) {
      setBlocked(!blocked);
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
      setDescription('');
      setTimeout(() => setReportOpen(false), 1800);
    } else {
      setFeedback(data.error || 'Unable to submit report.');
    }
  };

  return (
    <div>
      {/* Velvet Framed Portrait + Thumbnails */}
      <div className="velvet-card rounded-3xl p-2.5">
        <button
          type="button"
          onClick={() => setLightboxOpen(true)}
          className="group relative block aspect-[4/5] w-full overflow-hidden rounded-2xl bg-black/30"
        >
          <img
            src={activePhoto}
            alt={`${nickname} portrait`}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
          />
          <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full border border-white/20 bg-black/60 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-md">
            <Expand className="h-3 w-3" />
            Enlarge
          </span>
        </button>

        {photos.length > 1 && (
          <div className="mt-2.5 flex gap-2 overflow-x-auto pb-1">
            {photos.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setActivePhoto(p.photoUrl)}
                className={`h-16 w-16 shrink-0 overflow-hidden rounded-full border-2 transition-all ${
                  activePhoto === p.photoUrl
                    ? 'border-[#F43F6E] opacity-100 scale-105'
                    : 'border-white/15 opacity-70 hover:opacity-100'
                }`}
              >
                <img src={p.photoUrl} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Discreet Moderation Row */}
      <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl border border-white/15 bg-black/25 px-4 py-2.5 text-xs">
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

      {/* Fullscreen Lightbox */}
      {lightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/92 p-4 backdrop-blur-md"
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            className="absolute right-5 top-5 rounded-full border border-white/20 bg-white/10 p-2 text-white hover:bg-white/20"
          >
            <X className="h-6 w-6" />
          </button>
          <img
            src={activePhoto}
            alt={nickname}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[86vh] max-w-full rounded-2xl object-contain shadow-2xl"
          />
        </div>
      )}

      {/* Velvet Report Modal */}
      {reportOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
        >
          <div className="velvet-stage w-full max-w-md rounded-3xl p-6">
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
        </div>
      )}
    </div>
  );
}
