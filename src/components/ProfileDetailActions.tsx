'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Ban, Flag, X } from 'lucide-react';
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
      {/* Primary Portrait */}
      <div className="overflow-hidden rounded-3xl border border-[#EFE4E6] bg-white p-2 shadow-rose">
        <button
          type="button"
          onClick={() => setLightboxOpen(true)}
          className="relative block aspect-[4/5] w-full overflow-hidden rounded-2xl bg-warmwhite-subtle"
        >
          <img
            src={activePhoto}
            alt={`${nickname} portrait`}
            className="h-full w-full object-cover"
          />
          <span className="absolute bottom-3 right-3 rounded-full bg-charcoal/70 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
            Tap to enlarge
          </span>
        </button>

        {photos.length > 1 && (
          <div className="mt-2.5 flex gap-2 overflow-x-auto pb-1">
            {photos.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setActivePhoto(p.photoUrl)}
                className={`h-20 w-16 shrink-0 overflow-hidden rounded-xl border-2 transition-all ${
                  activePhoto === p.photoUrl
                    ? 'border-burgundy-700 opacity-100'
                    : 'border-transparent opacity-70 hover:opacity-100'
                }`}
              >
                <img src={p.photoUrl} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Safety & Moderation Buttons */}
      <div className="mt-4 flex items-center justify-between gap-2 rounded-2xl border border-[#EFE4E6] bg-white px-4 py-3 text-xs">
        <button
          type="button"
          onClick={() => setReportOpen(true)}
          className="inline-flex items-center gap-1.5 font-medium text-charcoal-secondary hover:text-burgundy-700"
        >
          <Flag className="h-3.5 w-3.5" />
          Report Profile
        </button>

        <button
          type="button"
          onClick={handleBlockToggle}
          className="inline-flex items-center gap-1.5 font-medium text-charcoal-secondary hover:text-red-700"
        >
          <Ban className="h-3.5 w-3.5" />
          {blocked ? 'Unblock Profile' : 'Block Profile'}
        </button>
      </div>

      {/* Lightbox */}
      {lightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/90 p-4"
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            className="absolute right-5 top-5 rounded-full bg-white/15 p-2 text-white hover:bg-white/25"
          >
            <X className="h-6 w-6" />
          </button>
          <img
            src={activePhoto}
            alt={nickname}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88vh] max-w-full rounded-2xl object-contain shadow-2xl"
          />
        </div>
      )}

      {/* Report Modal */}
      {reportOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/55 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-3xl border border-[#EFE4E6] bg-white p-6 shadow-rose-lg">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-2xl font-bold text-charcoal">
                Report {nickname}&apos;s Profile
              </h3>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="rounded-full p-1 text-charcoal-muted hover:text-charcoal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitReport} className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                  Reason
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="input-rose"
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
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                  Details for Moderation Team
                </label>
                <textarea
                  rows={4}
                  required
                  minLength={10}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe your concern clearly..."
                  className="input-rose"
                />
              </div>

              {feedback && (
                <p className="rounded-xl bg-warmwhite-subtle p-3 text-xs text-charcoal">
                  {feedback}
                </p>
              )}

              <div className="flex justify-end gap-2">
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
