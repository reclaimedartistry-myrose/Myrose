'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  BadgeCheck,
  CalendarCheck2,
  CalendarClock,
  Camera,
  CheckCircle2,
  Coins,
  Edit3,
  Eye,
  Film,
  Globe,
  Heart,
  KeyRound,
  LayoutDashboard,
  Loader2,
  LogOut,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  Upload,
  UserCheck,
} from '@/components/PremiumIcons';
import { MemberAvailabilityManager } from '@/components/MemberAvailabilityManager';
import { MemberPriceTagManager } from '@/components/MemberPriceTagManager';
import { ModernMediaSlider } from '@/components/ModernMediaSlider';
import { RoseAvailabilityBadge } from '@/components/RoseAvailabilityBadge';
import { TalkToAgentFab } from '@/components/TalkToAgentFab';
import {
  VaultPersistenceSync,
  snapshotSignedVault,
} from '@/components/VaultPersistenceSync';
import { showActionToast } from '@/components/ActionToast';
import {
  extractVideoPosterFile,
  optimizeImageFileForUpload,
} from '@/lib/media-optimizer';
import {
  formatBookingDurationType,
  getAllBookingOptionBreakdowns,
} from '@/lib/booking-pricing';
import type {
  AgentSupportMessage,
  PublicPhoto,
  RoseAvailabilityStatus,
  RoseBookingRecord,
} from '@/lib/types';

interface MemberMediaRow {
  id: string;
  photoUrl: string;
  posterUrl?: string | null;
  mediaType: 'image' | 'video';
  fileSizeBytes: number;
  isPrimary: boolean;
  approvalStatus: 'pending' | 'approved' | 'rejected';
  displayOrder: number;
}

interface RoseProfilePreviewData {
  id: string;
  nickname: string;
  age: number;
  generalLocation: string;
  state: string;
  lga: string;
  priceTagNgn: number;
  shortTimePriceNgn: number;
  overnightPriceNgn: number;
  availabilityStatus: RoseAvailabilityStatus;
  bookedHours: number | null;
  bookedAt: string | null;
  bookedUntil: string | null;
  viewsCount: number;
  shortBio: string;
  aboutMe: string;
  personality: string;
  connectionPreference: string;
  interests: string[];
  hobbies: string[];
  languages: string[];
  primaryPhotoUrl: string;
  status: string;
}

interface RoseMemberDashboardClientProps {
  userId?: string;
  initialTab: 'overview' | 'profile';
  profile: RoseProfilePreviewData;
  pendingChangeSummary?: string | null;
  initialMedia: MemberMediaRow[];
  initialBookings: RoseBookingRecord[];
  initialAgentMessages: AgentSupportMessage[];
}

const CHUNK_SIZE_BYTES = 3 * 1024 * 1024; // 3 MB chunks (safe on Vercel & supports up to 50 MB)
const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB

function formatMegabytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function RoseMemberDashboardClient({
  userId = '',
  initialTab,
  profile,
  pendingChangeSummary = null,
  initialMedia,
  initialBookings,
  initialAgentMessages,
}: RoseMemberDashboardClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'overview' | 'profile'>(initialTab);
  const [customerViewStyle, setCustomerViewStyle] = useState<'full' | 'card'>('full');
  const [media, setMedia] = useState<MemberMediaRow[]>(initialMedia);
  const [bookings, setBookings] = useState<RoseBookingRecord[]>(initialBookings);

  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadLabel, setUploadLabel] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [codeInputs, setCodeInputs] = useState<Record<string, string>>({});
  const [codeErrorById, setCodeErrorById] = useState<Record<string, string>>({});
  const [codeSuccessById, setCodeSuccessById] = useState<Record<string, string>>({});
  const [signingOut, setSigningOut] = useState(false);

  // Computed Overview KPIs
  const totalViews = profile.viewsCount;
  const totalBooked = bookings.length;
  const successfulMeetups = bookings.filter((b) => b.bookingStatus === 'completed').length;
  const activeBookings = bookings.filter((b) => b.bookingStatus !== 'cancelled');
  const totalRoseRevenueNgn = activeBookings.reduce(
    (sum, b) => sum + (b.roseEarningsNgn ?? 0),
    0
  );
  const totalGrossBookingsNgn = activeBookings.reduce((sum, b) => sum + b.totalAmountNgn, 0);

  const handleSignOut = async () => {
    setSigningOut(true);
    await fetch('/api/auth/logout', { method: 'POST' });
    showActionToast({
      tone: 'info',
      title: 'Signed out successfully',
      detail: 'Your Rose Member session has been closed.',
    });
    router.push('/');
    router.refresh();
  };

  const handleMediaFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0];
    e.target.value = '';
    if (!rawFile) return;

    setUploadError(null);
    setUploadSuccess(null);

    if (rawFile.size > MAX_UPLOAD_BYTES) {
      setUploadError(
        `Selected file is ${formatMegabytes(rawFile.size)}. Maximum allowed photo/video size is 50 MB.`
      );
      return;
    }

    const isVideo =
      rawFile.type.startsWith('video/') || /\.(mp4|webm|mov|ogv)$/i.test(rawFile.name);
    const isImage =
      rawFile.type.startsWith('image/') || /\.(jpg|jpeg|png|webp)$/i.test(rawFile.name);

    if (!isVideo && !isImage) {
      setUploadError(
        'Unsupported file type. Please choose a Photo (JPG, PNG, WebP) or Video (MP4, WebM, MOV) up to 50MB.'
      );
      return;
    }

    setUploading(true);
    setUploadProgress(5);
    setUploadLabel(`Optimising ${isVideo ? 'Video' : 'Photo'}...`);

    try {
      // Automatically optimise photos & capture video poster thumbnails on device before upload
      const file = isImage ? await optimizeImageFileForUpload(rawFile) : rawFile;
      const posterFile = isVideo ? await extractVideoPosterFile(rawFile) : null;

      setUploadLabel(`${isVideo ? 'Video' : 'Photo'} (${formatMegabytes(file.size)})`);

      let createdPhoto: MemberMediaRow | null = null;
      let pendingApproval = false;

      if (file.size <= CHUNK_SIZE_BYTES) {
        const fd = new FormData();
        fd.append('type', 'photo');
        fd.append('file', file);
        if (posterFile) fd.append('poster', posterFile);
        setUploadProgress(45);

        const res = await fetch('/api/member/upload', {
          method: 'POST',
          body: fd,
        });
        const data = (await res.json()) as {
          ok?: boolean;
          pendingAdminApproval?: boolean;
          error?: string;
          photo?: MemberMediaRow;
        };
        if (!res.ok || !data.ok || !data.photo) {
          throw new Error(data.error || 'Upload failed.');
        }
        createdPhoto = data.photo;
        pendingApproval = Boolean(data.pendingAdminApproval);
      } else {
        // Chunked upload for large photos & videos up to 50 MB
        const totalChunks = Math.ceil(file.size / CHUNK_SIZE_BYTES);
        const uploadId = `upl_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

        for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex += 1) {
          const start = chunkIndex * CHUNK_SIZE_BYTES;
          const end = Math.min(file.size, start + CHUNK_SIZE_BYTES);
          const slice = file.slice(start, end, file.type);

          const fd = new FormData();
          fd.append('type', 'photo');
          fd.append('uploadId', uploadId);
          fd.append('chunkIndex', String(chunkIndex));
          fd.append('totalChunks', String(totalChunks));
          fd.append('totalSize', String(file.size));
          fd.append('mimeType', file.type || (isVideo ? 'video/mp4' : 'image/jpeg'));
          fd.append('originalName', file.name);
          fd.append('chunk', slice, file.name);
          if (chunkIndex === totalChunks - 1 && posterFile) {
            fd.append('poster', posterFile);
          }

          const res = await fetch('/api/member/upload', {
            method: 'POST',
            body: fd,
          });
          const data = (await res.json()) as {
            ok?: boolean;
            completed?: boolean;
            pendingAdminApproval?: boolean;
            error?: string;
            photo?: MemberMediaRow;
          };

          if (!res.ok || !data.ok) {
            throw new Error(data.error || `Failed on chunk ${chunkIndex + 1}/${totalChunks}.`);
          }

          setUploadProgress(Math.min(98, Math.round(((chunkIndex + 1) / totalChunks) * 100)));

          if (data.completed && data.photo) {
            createdPhoto = data.photo;
            pendingApproval = Boolean(data.pendingAdminApproval);
          }
        }
      }

      setUploadProgress(100);
      setUploading(false);

      if (createdPhoto) {
        setMedia((prev) => [...prev, createdPhoto!]);
        if (userId) void snapshotSignedVault(`member_${userId}`);
        setUploadSuccess(
          pendingApproval
            ? `${createdPhoto.mediaType === 'video' ? 'Video' : 'Photo'} uploaded (${formatMegabytes(
                createdPhoto.fileSizeBytes || file.size
              )}) and submitted for Administrator approval!`
            : `${createdPhoto.mediaType === 'video' ? 'Video' : 'Photo'} uploaded (${formatMegabytes(
                createdPhoto.fileSizeBytes || file.size
              )}) and added to your gallery.`
        );
        showActionToast({
          tone: 'success',
          title: pendingApproval
            ? `${createdPhoto.mediaType === 'video' ? 'Video' : 'Photo'} sent for Admin approval`
            : `${createdPhoto.mediaType === 'video' ? 'Video' : 'Photograph'} uploaded successfully`,
          detail: pendingApproval
            ? 'It will appear on your public profile as soon as the Administrator approves it.'
            : 'Added to your member gallery.',
        });
        router.refresh();
      }
    } catch (err) {
      setUploading(false);
      setUploadProgress(0);
      setUploadError(err instanceof Error ? err.message : 'Upload failed.');
    }
  };

  const handleSetPrimary = async (photoId: string) => {
    const res = await fetch('/api/member/upload', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ photoId }),
    });
    const data = (await res.json()) as { ok?: boolean; pendingAdminApproval?: boolean; message?: string };
    if (res.ok && data.ok) {
      if (!data.pendingAdminApproval) {
        setMedia((prev) => prev.map((m) => ({ ...m, isPrimary: m.id === photoId })));
      }
      if (userId) void snapshotSignedVault(`member_${userId}`);
      showActionToast({
        tone: 'success',
        title: data.pendingAdminApproval
          ? 'Cover photo change sent for Admin approval'
          : 'Primary cover portrait updated',
        detail: data.message,
      });
      router.refresh();
    }
  };

  const handleDeleteMedia = async (photoId: string) => {
    const res = await fetch(`/api/member/upload?photoId=${encodeURIComponent(photoId)}`, {
      method: 'DELETE',
    });
    const data = (await res.json()) as { ok?: boolean; pendingAdminApproval?: boolean; message?: string };
    if (res.ok && data.ok) {
      if (!data.pendingAdminApproval) {
        setMedia((prev) => prev.filter((m) => m.id !== photoId));
      }
      if (userId) void snapshotSignedVault(`member_${userId}`);
      showActionToast({
        tone: 'info',
        title: data.pendingAdminApproval
          ? 'Removal request sent for Admin approval'
          : 'Gallery media deleted',
        detail: data.message,
      });
      router.refresh();
    }
  };

  const handleMarkMeetupCompleted = async (bookingId: string) => {
    const rawCode = (codeInputs[bookingId] || '').trim();
    if (!rawCode) {
      setCodeErrorById((prev) => ({
        ...prev,
        [bookingId]:
          'Enter the 6-digit Satisfaction Code given to you by the customer after your meet-up.',
      }));
      return;
    }

    setCompletingId(bookingId);
    setCodeErrorById((prev) => {
      const next = { ...prev };
      delete next[bookingId];
      return next;
    });

    try {
      const res = await fetch('/api/bookings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookingId, satisfactionCode: rawCode }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        booking?: RoseBookingRecord;
      };
      setCompletingId(null);

      if (!res.ok || !data.ok || !data.booking) {
        setCodeErrorById((prev) => ({
          ...prev,
          [bookingId]:
            data.error ||
            'Invalid Satisfaction Code. Please verify the 6-digit code with the customer.',
        }));
        return;
      }

      setBookings((prev) => prev.map((b) => (b.id === bookingId ? data.booking! : b)));
      setCodeSuccessById((prev) => ({
        ...prev,
        [bookingId]:
          'Customer Satisfaction Code verified! Recorded as a Successful Meet Up.',
      }));
      showActionToast({
        tone: 'success',
        title: 'Customer Satisfaction Code verified!',
        detail: 'Meet-up confirmed and recorded as completed.',
      });
      router.refresh();
    } catch {
      setCompletingId(null);
      setCodeErrorById((prev) => ({
        ...prev,
        [bookingId]: 'Connection error while verifying the Satisfaction Code.',
      }));
    }
  };

  // Build customer-facing media list for "How Customers See Your Profile"
  const customerGalleryItems: PublicPhoto[] =
    media.length > 0
      ? media.map((m, idx) => ({
          id: m.id,
          photoUrl: m.photoUrl,
          posterUrl: m.posterUrl,
          mediaType: m.mediaType,
          fileSizeBytes: m.fileSizeBytes,
          isPrimary: m.isPrimary,
          approvalStatus: m.approvalStatus,
          displayOrder: idx,
        }))
      : profile.primaryPhotoUrl
        ? [
            {
              id: 'primary',
              photoUrl: profile.primaryPhotoUrl,
              mediaType: 'image',
              isPrimary: true,
              approvalStatus: 'approved',
              displayOrder: 0,
            },
          ]
        : [];

  const coverPortraitUrl =
    media.find((m) => m.isPrimary && m.mediaType === 'image')?.photoUrl ||
    media.find((m) => m.mediaType === 'image')?.photoUrl ||
    profile.primaryPhotoUrl;

  const customerPricingOptions = getAllBookingOptionBreakdowns(profile.priceTagNgn);

  const hasPendingAdminChanges =
    profile.status === 'approved' &&
    (Boolean(pendingChangeSummary) || media.some((m) => m.approvalStatus === 'pending'));

  return (
    <div className="mx-auto max-w-5xl px-3.5 pb-28 pt-5 sm:px-6 sm:pt-8">
      {userId && <VaultPersistenceSync scopeKey={`member_${userId}`} />}

      {/* Top Rose Header + Segmented Navigation + Sign Out */}
      <div className="velvet-stage rounded-3xl p-4 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-full border-2 border-[#F43F6E] bg-[#2A0510] p-0.5 shadow-lg">
              {coverPortraitUrl ? (
                <img
                  src={coverPortraitUrl}
                  alt={profile.nickname}
                  decoding="async"
                  onError={(e) => {
                    e.currentTarget.src = '/images/center-rose.webp?v=3';
                  }}
                  className="h-full w-full rounded-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center rounded-full text-xs text-[#FDA4BA]">
                  Rose
                </div>
              )}
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#FDA4BA]">
                  Private Rose Dashboard
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-950/60 px-2.5 py-0.5 text-[10px] font-semibold capitalize text-emerald-300">
                  <BadgeCheck className="h-3 w-3" />
                  {profile.status.replace('_', ' ')}
                </span>
                <RoseAvailabilityBadge
                  availabilityStatus={profile.availabilityStatus}
                  bookedHours={profile.bookedHours}
                  bookedAt={profile.bookedAt}
                  bookedUntil={profile.bookedUntil}
                  compact
                />
              </div>
              <h1 className="mt-0.5 truncate text-xl font-bold text-white sm:text-2xl">
                Welcome, {profile.nickname}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {profile.status === 'approved' && (
              <Link
                href="/discover"
                className="btn-burgundy px-4 py-2 text-xs font-semibold"
              >
                <Eye className="h-3.5 w-3.5 shrink-0" />
                <span>Available Roses</span>
              </Link>
            )}

            <Link href="/member/application" className="btn-outline-rose px-4 py-2 text-xs">
              <Edit3 className="h-3.5 w-3.5 shrink-0" />
              <span>Edit Info</span>
            </Link>

            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="inline-flex items-center justify-center gap-1.5 rounded-full border border-white/25 bg-black/35 px-4 py-2 text-xs font-semibold text-[#FFE4EC] transition hover:border-rose-300 hover:bg-rose-950/70 hover:text-white active:scale-95"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0 text-[#FDA4BA]" />
              <span>{signingOut ? 'Signing Out...' : 'Sign Out'}</span>
            </button>
          </div>
        </div>

        {/* Modern 2-Tab Switcher: Overview | Profile (How Customers See Your Profile) */}
        <div className="mt-5 grid grid-cols-2 gap-2 rounded-2xl border border-white/14 bg-black/35 p-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition sm:text-sm ${
              activeTab === 'overview'
                ? 'bg-gradient-to-r from-[#E11D48] to-[#9E0E35] text-white shadow-[0_6px_20px_rgba(225,29,72,0.45)]'
                : 'text-[#FFD4E0]/80 hover:bg-white/5 hover:text-white'
            }`}
          >
            <LayoutDashboard className="h-4 w-4 shrink-0" />
            <span>Overview</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition sm:text-sm ${
              activeTab === 'profile'
                ? 'bg-gradient-to-r from-[#E11D48] to-[#9E0E35] text-white shadow-[0_6px_20px_rgba(225,29,72,0.45)]'
                : 'text-[#FFD4E0]/80 hover:bg-white/5 hover:text-white'
            }`}
          >
            <Eye className="h-4 w-4 shrink-0" />
            <span className="truncate">Profile (Customer View)</span>
          </button>
        </div>

        {hasPendingAdminChanges && (
          <div className="mt-4 rounded-2xl border border-amber-400/40 bg-amber-950/55 px-4 py-3 text-xs text-amber-100">
            <strong className="font-semibold text-amber-200">
              Profile Update Awaiting Administrator Approval:
            </strong>{' '}
            {pendingChangeSummary || 'New media uploaded for review.'} Your previously approved profile remains live for customers while the Administrator reviews your update.
          </div>
        )}

        {(profile.status === 'draft' || profile.status === 'corrections_requested') && (
          <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-[#F43F6E]/40 bg-[#260711]/90 p-3.5 sm:flex-row sm:items-center sm:justify-between sm:p-4">
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-wider text-[#FDA4BA]">
                {profile.status === 'corrections_requested'
                  ? 'Action Required — Update Your Profile'
                  : 'Complete Your Rose Profile'}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-[#FFE4EC]/85">
                Fill in your bio, verification details, and photos so the Administrator can approve your profile.
              </p>
            </div>
            <Link
              href="/member/application"
              className="btn-burgundy shrink-0 px-4 py-2.5 text-xs"
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>Complete Profile Details</span>
            </Link>
          </div>
        )}
      </div>

      {/* ========================================================================
          TAB 1: OVERVIEW (KPIs + Add Photos/Videos up to 50MB + Price Tag + Bookings)
         ======================================================================== */}
      {activeTab === 'overview' && (
        <div className="mt-6 space-y-6">
          {/* 4 Requested Overview Metric Cards */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="card-rose min-w-0 p-3.5 sm:p-5">
              <div className="flex items-center justify-between gap-1">
                <span className="truncate text-[10px] font-semibold uppercase tracking-wider text-[#FDA4BA] sm:text-[11px]">
                  Total Views
                </span>
                <Eye className="h-4 w-4 shrink-0 text-[#F43F6E]" />
              </div>
              <p className="mt-2 truncate text-xl font-bold tabular-nums text-white sm:text-3xl">
                {totalViews.toLocaleString()}
              </p>
              <p className="mt-1 text-[11px] text-[#FFD4E0]/75">Customer profile impressions</p>
            </div>

            <div className="card-rose min-w-0 p-3.5 sm:p-5">
              <div className="flex items-center justify-between gap-1">
                <span className="truncate text-[10px] font-semibold uppercase tracking-wider text-[#FDA4BA] sm:text-[11px]">
                  Total Booked
                </span>
                <CalendarCheck2 className="h-4 w-4 shrink-0 text-[#F43F6E]" />
              </div>
              <p className="mt-2 truncate text-xl font-bold tabular-nums text-white sm:text-3xl">
                {totalBooked.toLocaleString()}
              </p>
              <p className="mt-1 text-[11px] text-[#FFD4E0]/75">Confirmed &amp; active requests</p>
            </div>

            <div className="card-rose min-w-0 p-3.5 sm:p-5">
              <div className="flex items-center justify-between gap-1">
                <span className="truncate text-[10px] font-semibold uppercase tracking-wider text-[#FDA4BA] sm:text-[11px]">
                  Meet Ups
                </span>
                <UserCheck className="h-4 w-4 shrink-0 text-emerald-400" />
              </div>
              <p className="mt-2 truncate text-xl font-bold tabular-nums text-white sm:text-3xl">
                {successfulMeetups.toLocaleString()}
              </p>
              <p className="mt-1 text-[11px] text-emerald-300/90">Completed gentleman dates</p>
            </div>

            <div className="velvet-stage min-w-0 rounded-2xl p-3.5 sm:p-5">
              <div className="flex items-center justify-between gap-1">
                <span className="truncate text-[10px] font-semibold uppercase tracking-wider text-[#FDA4BA] sm:text-[11px]">
                  Total Revenue
                </span>
                <Coins className="h-4 w-4 shrink-0 text-amber-300" />
              </div>
              <p className="mt-2 truncate text-xl font-bold tabular-nums text-white sm:text-3xl">
                ₦{totalRoseRevenueNgn.toLocaleString()}
              </p>
              <p className="mt-1 truncate text-[11px] text-[#FFD4E0]/80">
                Your 90% (Gross: ₦{totalGrossBookingsNgn.toLocaleString()})
              </p>
            </div>
          </div>

          {/* Live Availability & Booked Duration Control */}
          <MemberAvailabilityManager
            initialStatus={profile.availabilityStatus}
            initialBookedHours={profile.bookedHours}
            initialBookedAt={profile.bookedAt}
            initialBookedUntil={profile.bookedUntil}
          />

          {/* Add Photos & Videos up to 50MB */}
          <div className="card-rose p-4 sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#FDA4BA]">
                  <Film className="h-3.5 w-3.5 text-[#F43F6E]" />
                  Photos &amp; Videos Studio
                </span>
                <h2 className="mt-0.5 text-lg font-bold text-white sm:text-xl">
                  Add Photos &amp; Videos (Up to 50MB Each)
                </h2>
                <p className="mt-0.5 text-xs text-[#FFD4E0]/80">
                  Upload crisp portraits (JPG, PNG, WebP) or short introduction videos (MP4, WebM,
                  MOV) up to 50MB.
                </p>
              </div>

              <label
                className={`btn-burgundy shrink-0 cursor-pointer px-5 py-3 text-xs ${
                  uploading ? 'pointer-events-none opacity-70' : ''
                }`}
              >
                {uploading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Uploading {uploadProgress}%</span>
                  </>
                ) : (
                  <>
                    <Upload className="h-4 w-4 shrink-0" />
                    <span>Add Photo / Video (Max 50MB)</span>
                  </>
                )}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime"
                  onChange={handleMediaFileSelect}
                  disabled={uploading}
                  className="hidden"
                />
              </label>
            </div>

            {/* Live Progress Bar During Upload */}
            {uploading && (
              <div className="mt-4 rounded-2xl border border-[#FF85A2]/30 bg-black/35 p-3.5">
                <div className="flex items-center justify-between text-xs text-white">
                  <span>Uploading {uploadLabel}...</span>
                  <span className="font-bold tabular-nums">{uploadProgress}%</span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#FDA4BA] via-[#F43F6E] to-[#E11D48] transition-all duration-200"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            {uploadSuccess && (
              <div className="mt-4 flex items-start gap-2 rounded-2xl border border-emerald-400/35 bg-emerald-950/55 p-3 text-xs text-emerald-100">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                <span>{uploadSuccess}</span>
              </div>
            )}

            {uploadError && (
              <div className="mt-4 flex items-start gap-2 rounded-2xl border border-rose-400/35 bg-rose-950/60 p-3 text-xs text-rose-100">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
                <span>{uploadError}</span>
              </div>
            )}

            {/* Media Grid */}
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {media.map((item) => {
                const isVid =
                  item.mediaType === 'video' ||
                  /\.(mp4|webm|mov|ogv)(\?|$)/i.test(item.photoUrl);
                return (
                  <div
                    key={item.id}
                    className="group relative overflow-hidden rounded-2xl border border-white/15 bg-black/40"
                  >
                    <div className="aspect-[4/5] w-full">
                      {isVid ? (
                        <video
                          src={item.photoUrl}
                          controls
                          playsInline
                          preload="metadata"
                          className="h-full w-full bg-black object-cover"
                        />
                      ) : (
                        <img
                          src={item.photoUrl}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      )}
                    </div>

                    {/* Top Badges */}
                    <div className="pointer-events-none absolute left-2 top-2 flex flex-wrap gap-1">
                      {item.isPrimary && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-[#E11D48] px-2 py-0.5 text-[10px] font-semibold text-white shadow">
                          <Star className="h-2.5 w-2.5 fill-current" />
                          Cover
                        </span>
                      )}
                      {isVid && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-black/75 px-2 py-0.5 text-[10px] font-semibold text-[#FDA4BA]">
                          <Film className="h-2.5 w-2.5" />
                          Video
                        </span>
                      )}
                    </div>

                    {/* Delete Button */}
                    <button
                      type="button"
                      onClick={() => handleDeleteMedia(item.id)}
                      aria-label="Delete media"
                      className="absolute right-2 top-2 rounded-full bg-black/70 p-1.5 text-rose-300 transition hover:bg-rose-900 hover:text-white"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>

                    {/* Footer Bar */}
                    <div className="flex items-center justify-between gap-1 bg-black/65 px-2.5 py-1.5 text-[10px] text-[#FFD4E0]">
                      <span>
                        {item.fileSizeBytes > 0
                          ? formatMegabytes(item.fileSizeBytes)
                          : item.approvalStatus}
                      </span>
                      {!isVid && !item.isPrimary && (
                        <button
                          type="button"
                          onClick={() => handleSetPrimary(item.id)}
                          className="font-semibold text-[#FDA4BA] hover:text-white"
                        >
                          Set Cover
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Quick Add Tile */}
              <label className="flex aspect-[4/5] cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#FF85A2]/35 bg-white/[0.03] p-4 text-center text-xs font-semibold text-[#FDA4BA] transition hover:border-[#F43F6E] hover:bg-white/[0.06] hover:text-white">
                <Camera className="h-6 w-6 text-[#F43F6E]" />
                <span>Add Photo or Video</span>
                <span className="text-[10px] font-normal text-[#FFD4E0]/70">Up to 50MB</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime"
                  onChange={handleMediaFileSelect}
                  disabled={uploading}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* Short Time & Overnight Price Manager */}
          <MemberPriceTagManager
            initialShortTimePriceNgn={profile.shortTimePriceNgn}
            initialOvernightPriceNgn={profile.overnightPriceNgn}
            isApproved={profile.status === 'approved'}
          />

          {/* Bookings & Mark Successful Meet Up */}
          <div className="card-rose p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#FDA4BA]">
                  Bookings &amp; Meet Ups
                </span>
                <h2 className="text-lg font-bold text-white sm:text-xl">
                  Your Customer Bookings ({bookings.length})
                </h2>
              </div>
              <span className="rounded-full border border-white/15 bg-black/30 px-3 py-1 text-[11px] text-[#FFD4E0]">
                {successfulMeetups} Successful Meet {successfulMeetups === 1 ? 'Up' : 'Ups'}
              </span>
            </div>

            {bookings.length === 0 ? (
              <p className="mt-3 text-xs leading-relaxed text-[#E2BEC8]">
                No customer bookings yet. When a customer books you, their meeting location,
                contact email, phone number, and payment status appear right here.
              </p>
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-3.5">
                {bookings.map((b) => (
                  <div
                    key={b.id}
                    className="rounded-2xl border border-white/14 bg-black/30 p-4 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                      <div>
                        <span className="font-mono text-[11px] font-semibold text-[#FDA4BA]">
                          {b.bookingCode}
                        </span>
                        <h3 className="text-sm font-semibold text-white">{b.customerName}</h3>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full border border-[#FF85A2]/45 bg-[#E11D48]/25 px-2.5 py-0.5 text-[11px] font-semibold text-[#FFD4E0]">
                          {formatBookingDurationType(b.bookingType, b.bookingDays)}
                        </span>
                        <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                          Your Payout: ₦{(b.roseEarningsNgn ?? 0).toLocaleString()}
                        </span>
                        {b.bookingStatus === 'completed' ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-950/75 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                            <CheckCircle2 className="h-3 w-3" />
                            Verified Meet Up (Satisfied)
                          </span>
                        ) : (
                          <span className="rounded-full border border-amber-400/35 bg-amber-950/60 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200">
                            {b.paymentStatus === 'paid_online'
                              ? 'Paid Online (Paystack)'
                              : b.paymentStatus === 'due_on_arrival'
                                ? 'Pay on Arrival (+10%)'
                                : b.paymentStatus === 'due_before_departure'
                                  ? 'Pay Before Departure (+15%)'
                                  : 'Awaiting Payment'}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div>
                        <p className="text-[11px] font-semibold text-[#FDA4BA]">
                          Meeting Location
                        </p>
                        <p className="mt-0.5 flex items-start gap-1.5 text-white">
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F43F6E]" />
                          <span>
                            {b.meetingLocationDetails} ({b.meetingCity})
                          </span>
                        </p>
                        {b.preferredDateTime && (
                          <p className="mt-1 flex items-center gap-1.5 text-[#FFD4E0]/85">
                            <CalendarClock className="h-3.5 w-3.5 shrink-0 text-[#FDA4BA]" />
                            <span>{b.preferredDateTime}</span>
                          </p>
                        )}
                      </div>

                      <div>
                        <p className="text-[11px] font-semibold text-[#FDA4BA]">
                          Customer Contact
                        </p>
                        <p className="mt-0.5 flex items-center gap-1.5 text-white">
                          <Phone className="h-3.5 w-3.5 shrink-0 text-[#F43F6E]" />
                          <a href={`tel:${b.customerPhone}`} className="underline">
                            {b.customerPhone}
                          </a>
                        </p>
                        <p className="mt-1 flex items-center gap-1.5 break-all text-[#FFD4E0]/90">
                          <Mail className="h-3.5 w-3.5 shrink-0 text-[#FDA4BA]" />
                          <a href={`mailto:${b.customerEmail}`} className="underline">
                            {b.customerEmail}
                          </a>
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 border-t border-white/10 pt-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#FFD4E0]/75">
                        <span>
                          Total Paid/Due: ₦{b.totalAmountNgn.toLocaleString()} (Net Payout: ₦
                          {(b.roseEarningsNgn ?? 0).toLocaleString()})
                        </span>
                        {b.bookingStatus === 'completed' && b.meetupVerifiedAt && (
                          <span className="text-emerald-300">
                            Code verified{' '}
                            {new Date(b.meetupVerifiedAt).toLocaleString('en-NG', {
                              month: 'short',
                              day: 'numeric',
                              hour: 'numeric',
                              minute: '2-digit',
                            })}
                          </span>
                        )}
                      </div>

                      {codeSuccessById[b.id] && (
                        <div className="mt-2.5 flex items-start gap-2 rounded-xl border border-emerald-400/35 bg-emerald-950/55 p-2.5 text-[11px] text-emerald-100">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300" />
                          <span>{codeSuccessById[b.id]}</span>
                        </div>
                      )}

                      {b.bookingStatus !== 'completed' && b.bookingStatus !== 'cancelled' && (
                        <div className="mt-3 rounded-2xl border border-[#FF85A2]/30 bg-black/40 p-3">
                          <p className="flex items-center gap-1.5 text-[11px] font-semibold text-[#FDA4BA]">
                            <KeyRound className="h-3.5 w-3.5 shrink-0 text-[#F43F6E]" />
                            <span>Confirm Meet-Up &amp; Customer Satisfaction</span>
                          </p>
                          <p className="mt-0.5 text-[11px] leading-relaxed text-[#FFD4E0]/80">
                            Ask {b.customerName} for their <strong>6-digit Satisfaction Code</strong>{' '}
                            once you have met and they are satisfied, then enter it below to record a
                            Successful Meet Up:
                          </p>

                          <div className="mt-2.5 flex flex-col gap-2 sm:flex-row sm:items-center">
                            <input
                              type="text"
                              inputMode="numeric"
                              maxLength={7}
                              value={codeInputs[b.id] || ''}
                              onChange={(e) =>
                                setCodeInputs((prev) => ({
                                  ...prev,
                                  [b.id]: e.target.value.replace(/[^0-9\s-]/g, ''),
                                }))
                              }
                              placeholder="Enter 6-digit customer code"
                              className="input-rose py-2 font-mono text-xs font-bold tracking-[0.16em] sm:w-52"
                            />
                            <button
                              type="button"
                              disabled={completingId === b.id}
                              onClick={() => handleMarkMeetupCompleted(b.id)}
                              className="inline-flex items-center justify-center gap-1.5 rounded-full border border-emerald-400/50 bg-emerald-600/35 px-4 py-2 text-xs font-semibold text-emerald-100 transition hover:bg-emerald-600/55 active:scale-95 disabled:opacity-60"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                              <span>
                                {completingId === b.id
                                  ? 'Verifying Code...'
                                  : 'Verify Code & Record Meet Up'}
                              </span>
                            </button>
                          </div>

                          {codeErrorById[b.id] && (
                            <div className="mt-2 flex items-start gap-1.5 text-[11px] text-rose-300">
                              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                              <span>{codeErrorById[b.id]}</span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================
          TAB 2: PROFILE — HOW CUSTOMERS SEE YOUR PROFILE + SIGN OUT
         ======================================================================== */}
      {activeTab === 'profile' && (
        <div className="mt-6 space-y-6">
          {/* Preview Mode Toggle Banner */}
          <div className="flex flex-col gap-3 rounded-2xl border border-[#FF85A2]/30 bg-[#1F050E]/90 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FDA4BA]">
                <Sparkles className="h-3.5 w-3.5 text-[#F43F6E]" />
                Live Customer Preview
              </p>
              <p className="mt-0.5 text-xs text-[#FFD4E0]/80">
                This is the exact profile &amp; media slider paying customers see. Your private
                address, legal surname, phone, and ID remain strictly hidden.
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 rounded-full border border-white/15 bg-black/40 p-1">
              <button
                type="button"
                onClick={() => setCustomerViewStyle('full')}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  customerViewStyle === 'full'
                    ? 'bg-[#E11D48] text-white'
                    : 'text-[#FFD4E0]/75 hover:text-white'
                }`}
              >
                Full Profile Page
              </button>
              <button
                type="button"
                onClick={() => setCustomerViewStyle('card')}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  customerViewStyle === 'card'
                    ? 'bg-[#E11D48] text-white'
                    : 'text-[#FFD4E0]/75 hover:text-white'
                }`}
              >
                Discovery Card
              </button>
            </div>
          </div>

          {customerViewStyle === 'full' ? (
            /* Exact Customer Full Profile View with Modern Media Slider */
            <div className="velvet-stage overflow-hidden rounded-3xl px-4 py-6 sm:rounded-[32px] sm:px-8 sm:py-8">
              <div className="grid grid-cols-1 gap-7 lg:grid-cols-12">
                <div className="min-w-0 lg:col-span-5">
                  <ModernMediaSlider
                    nickname={profile.nickname}
                    primaryPhotoUrl={coverPortraitUrl}
                    mediaItems={customerGalleryItems}
                  />
                </div>

                <div className="min-w-0 lg:col-span-7">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="inline-flex items-center gap-2 text-2xl font-semibold tracking-[-0.02em] text-white sm:text-3xl">
                        {profile.nickname}, {profile.age}
                        <Heart className="h-4 w-4 fill-white text-white" />
                      </h2>
                      <p className="mt-1 text-xs font-medium uppercase tracking-[0.08em] text-[#FFD4E0]/80">
                        {profile.lga}, {profile.state} • 18+ Verified Rose
                      </p>
                    </div>
                    <RoseAvailabilityBadge
                      availabilityStatus={profile.availabilityStatus}
                      bookedHours={profile.bookedHours}
                      bookedAt={profile.bookedAt}
                      bookedUntil={profile.bookedUntil}
                    />
                  </div>

                  {/* Customer Price Tag & 3 Booking Options Preview */}
                  <div className="mt-5 rounded-3xl border border-[#FF85A2]/40 bg-gradient-to-br from-[#6B0A26]/70 via-[#3B0616]/85 to-[#1D030C]/90 p-4 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#FDA4BA]">
                          Short Time &amp; Overnight Rates
                        </p>
                        <p className="mt-0.5 text-lg font-bold tabular-nums text-white sm:text-xl">
                          Short Time: ₦{profile.shortTimePriceNgn.toLocaleString()} • Overnight: ₦
                          {profile.overnightPriceNgn.toLocaleString()}
                        </p>
                      </div>
                      <span className="rounded-full border border-white/25 bg-white/10 px-4 py-2 text-xs font-semibold text-white">
                        Book {profile.nickname}
                      </span>
                    </div>

                    <div className="mt-3.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                      {customerPricingOptions.map((o) => (
                        <div
                          key={o.paymentOption}
                          className="rounded-2xl border border-white/15 bg-black/30 p-2.5 text-left"
                        >
                          <span className="text-[10px] font-semibold text-[#FDA4BA]">
                            {o.shortBadge}
                          </span>
                          <p className="mt-1 text-sm font-bold tabular-nums text-white">
                            ₦{o.totalAmountNgn.toLocaleString()}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="mt-5 space-y-4 border-t hairline-rose pt-5">
                    <div>
                      <p className="text-[11px] font-semibold text-white/90">Introduction</p>
                      <p className="mt-0.5 text-xs leading-relaxed text-[#FFE4EC]/85">
                        {profile.shortBio || 'No short bio added yet.'}
                      </p>
                    </div>

                    <div>
                      <p className="text-[11px] font-semibold text-white/90">About Me</p>
                      <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-[#FFD4E0]/78">
                        {profile.aboutMe || 'Complete your application form to share more about yourself.'}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 gap-4 border-t hairline-rose pt-4 sm:grid-cols-2">
                      <div>
                        <p className="text-[11px] font-semibold text-white/90">Personality</p>
                        <p className="mt-0.5 text-xs leading-relaxed text-[#FFD4E0]/78">
                          {profile.personality || 'Warm & respectful'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold text-white/90">
                          Companionship Style
                        </p>
                        <p className="mt-0.5 text-xs leading-relaxed text-[#FFD4E0]/78">
                          {profile.connectionPreference || 'Romantic Companionship'}
                        </p>
                      </div>
                    </div>

                    {[...profile.interests, ...profile.hobbies].length > 0 && (
                      <div className="border-t hairline-rose pt-4">
                        <p className="text-[11px] font-semibold text-white/90">
                          Interests &amp; Leisure
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {[...profile.interests, ...profile.hobbies].map((item) => (
                            <span key={item} className="velvet-pill px-3 py-1 text-[11px]">
                              {item}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {profile.languages.length > 0 && (
                      <div className="flex items-center gap-2 text-xs text-[#FFD4E0]/80">
                        <Globe className="h-3.5 w-3.5 text-[#F43F6E]" />
                        <span>
                          <strong className="font-semibold text-white">Languages:</strong>{' '}
                          {profile.languages.join(', ')}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* Exact Customer Discovery Spotlight Card View */
            <div className="mx-auto max-w-sm pt-12">
              <div className="velvet-card relative rounded-[28px] px-6 pb-6 pt-20 text-center">
                <div className="absolute -top-14 left-1/2 -translate-x-1/2">
                  <div className="h-32 w-32 overflow-hidden rounded-full border-[3px] border-[#F43F6E] bg-[#2A0510] p-1 shadow-[0_14px_34px_rgba(0,0,0,0.65)]">
                    <img
                      src={coverPortraitUrl}
                      alt={profile.nickname}
                      className="h-full w-full rounded-full object-cover"
                    />
                  </div>
                </div>

                <h2 className="mt-2 text-xl font-semibold text-white">
                  {profile.nickname}, {profile.age}
                </h2>
                <div className="mt-1.5 flex flex-wrap items-center justify-center gap-1.5">
                  <RoseAvailabilityBadge
                    availabilityStatus={profile.availabilityStatus}
                    bookedHours={profile.bookedHours}
                    bookedAt={profile.bookedAt}
                    bookedUntil={profile.bookedUntil}
                  />
                </div>
                <div className="mt-1.5 flex flex-wrap items-center justify-center gap-1.5">
                  <span className="rounded-full border border-[#FF85A2]/50 bg-black/35 px-2.5 py-0.5 text-[10px] font-bold tabular-nums text-white">
                    Short: ₦{profile.shortTimePriceNgn.toLocaleString()}
                  </span>
                  <span className="rounded-full border border-white/25 bg-black/35 px-2.5 py-0.5 text-[10px] font-bold tabular-nums text-[#FFD4E0]">
                    Overnight: ₦{profile.overnightPriceNgn.toLocaleString()}
                  </span>
                </div>
                <p className="mx-auto mt-2.5 line-clamp-3 max-w-xs text-xs leading-relaxed text-[#FFE4EC]/85">
                  {profile.shortBio}
                </p>

                <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                  {profile.interests.slice(0, 3).map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full border border-white/18 bg-black/20 px-2.5 py-0.5 text-[10px] text-[#FFD4E0]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>

                <div className="mt-5 flex justify-center gap-2">
                  <span className="btn-burgundy pointer-events-none px-5 py-2 text-[11px] uppercase">
                    Book • ₦{profile.priceTagNgn.toLocaleString()}
                  </span>
                  <span className="btn-outline-rose pointer-events-none px-4 py-2 text-[11px] uppercase">
                    Profile
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Profile Tab Bottom Actions: Edit Profile + Privacy Assurance + Sign Out */}
          <div className="card-rose flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3 text-xs text-[#FFD4E0]/80">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#F43F6E]" />
              <div>
                <p className="font-semibold text-white">Account Controls &amp; Privacy</p>
                <p className="mt-0.5">
                  Update your bio, hobbies, or upload more photos &amp; videos anytime, or sign out
                  securely below.
                </p>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap gap-2">
              <Link href="/member/application" className="btn-burgundy px-5 py-2.5 text-xs">
                <Edit3 className="h-3.5 w-3.5 shrink-0" />
                <span>Edit Profile Details</span>
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                className="btn-outline-rose px-5 py-2.5 text-xs"
              >
                <LogOut className="h-3.5 w-3.5 shrink-0" />
                <span>{signingOut ? 'Signing Out...' : 'Sign Out'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Bottom "Talk to an Agent" Button */}
      <TalkToAgentFab
        initialMessages={initialAgentMessages}
        memberNickname={profile.nickname}
      />
    </div>
  );
}
