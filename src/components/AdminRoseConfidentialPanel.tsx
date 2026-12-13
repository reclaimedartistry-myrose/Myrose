'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { showActionToast } from '@/components/ActionToast';
import { snapshotSignedVault } from '@/components/VaultPersistenceSync';
import {
  BadgeCheck,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  FileCheck2,
  Loader2,
  Lock,
  Mail,
  MapPin,
  PauseCircle,
  Phone,
  PlayCircle,
  ShieldCheck,
  Trash2,
  User,
} from '@/components/PremiumIcons';
import { RoseAvailabilityBadge } from '@/components/RoseAvailabilityBadge';
import type { AdminConfidentialInfo, PublicMemberProfile } from '@/lib/types';

function formatStatusLabel(status: string): {
  label: string;
  tone: string;
  note: string;
} {
  switch (status) {
    case 'approved':
      return {
        label: 'Approved & Publicly Live',
        tone: 'border-emerald-400/50 bg-emerald-950/60 text-emerald-200',
        note: 'Visible to verified 24h customers and peer Roses on Discovery.',
      };
    case 'awaiting_registration':
      return {
        label: 'Authorised • Awaiting First Sign-In',
        tone: 'border-sky-400/50 bg-sky-950/60 text-sky-200',
        note: 'Visible ONLY to Admin. Her profile shell is ready and will fill in as soon as she signs in.',
      };
    case 'pending_review':
      return {
        label: 'Submitted • Pending Admin Approval',
        tone: 'border-amber-400/50 bg-amber-950/60 text-amber-200',
        note: 'Visible ONLY to Admin until approved.',
      };
    case 'draft':
      return {
        label: 'Registered • Draft Profile',
        tone: 'border-amber-300/40 bg-amber-950/45 text-amber-100',
        note: 'Visible ONLY to Admin while she completes her profile details.',
      };
    case 'rejected':
      return {
        label: 'Rejected (Hidden from Public)',
        tone: 'border-rose-400/60 bg-rose-950/65 text-rose-200',
        note: 'Visible ONLY to Admin. Tap "Approve & Publish" below anytime to restore her to Discovery.',
      };
    case 'suspended':
      return {
        label: 'Suspended (Hidden from Public)',
        tone: 'border-slate-400/50 bg-slate-900/75 text-slate-200',
        note: 'Visible ONLY to Admin while suspended.',
      };
    default:
      return {
        label: status.replace(/_/g, ' '),
        tone: 'border-white/25 bg-black/40 text-white',
        note: 'Visible ONLY to Admin.',
      };
  }
}

export function AdminRoseConfidentialPanel({
  profile,
  confidential,
}: {
  profile: PublicMemberProfile;
  confidential: AdminConfidentialInfo;
}) {
  const router = useRouter();
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const statusMeta = formatStatusLabel(profile.status);
  const targetAppOrProfileId =
    confidential.applicationId || profile.id || profile.userId;

  const legalFullName = `${confidential.legalFirstName} ${confidential.legalLastName}`.trim();
  const cleanDigits = confidential.phoneNumber.replace(/[^\d]/g, '');
  const whatsappHref = cleanDigits
    ? `https://wa.me/${cleanDigits.startsWith('0') ? `234${cleanDigits.slice(1)}` : cleanDigits}`
    : null;

  const approvedMediaCount = profile.galleryPhotos.filter(
    (p) => p.approvalStatus === 'approved'
  ).length;
  const pendingMediaCount = profile.galleryPhotos.filter(
    (p) => p.approvalStatus === 'pending'
  ).length;
  const rejectedMediaCount = profile.galleryPhotos.filter(
    (p) => p.approvalStatus === 'rejected'
  ).length;

  async function copyValue(key: string, val: string) {
    if (!val) return;
    try {
      await navigator.clipboard.writeText(val);
      setCopiedField(key);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {}
  }

  async function runAdminAction(
    action: 'approve' | 'suspend' | 'reactivate' | 'approve_changes',
    label: string
  ) {
    setBusyAction(action);
    setNotice(null);
    try {
      const res = await fetch(
        `/api/admin/applications/${encodeURIComponent(targetAppOrProfileId)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error || `Could not ${label.toLowerCase()}.`;
        setNotice({ type: 'error', text: msg });
        showActionToast({ tone: 'danger', title: label, detail: msg });
      } else {
        const msg = data.message || `${label} completed and saved to cloud.`;
        setNotice({ type: 'success', text: msg });
        void snapshotSignedVault('admin_master');
        showActionToast({ tone: 'success', title: label, detail: msg });
        router.refresh();
      }
    } catch {
      setNotice({ type: 'error', text: 'Network error while updating Rose status.' });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDeleteAndRevoke() {
    setBusyAction('delete');
    setNotice(null);
    try {
      const res = await fetch(
        `/api/admin/applications/${encodeURIComponent(targetAppOrProfileId)}`,
        {
          method: 'DELETE',
        }
      );
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error || 'Could not delete profile and revoke access.';
        setNotice({ type: 'error', text: msg });
        showActionToast({
          tone: 'danger',
          title: 'Delete & Revoke Failed',
          detail: msg,
        });
        setBusyAction(null);
        return;
      }

      void snapshotSignedVault('admin_master');
      showActionToast({
        tone: 'warning',
        title: `${profile.nickname} deleted & access revoked`,
        detail: `${confidential.email} can no longer access MY ROSE.`,
      });
      router.push('/admin/profiles');
      router.refresh();
    } catch {
      setNotice({
        type: 'error',
        text: 'Network error while deleting profile and revoking access.',
      });
      setBusyAction(null);
    }
  }

  return (
    <div className="mt-4 space-y-3">
      {notice && (
        <div
          className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium ${
            notice.type === 'success'
              ? 'border-emerald-400/50 bg-emerald-950/70 text-emerald-100'
              : 'border-rose-400/50 bg-rose-950/70 text-rose-100'
          }`}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-[11px] underline opacity-80 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Public Pricing & Availability Snapshot for Admin */}
      <div className="rounded-2xl border border-[#FF85A2]/35 bg-black/30 p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.07em] ${statusMeta.tone}`}
            >
              {statusMeta.label}
            </span>
            <RoseAvailabilityBadge
              availabilityStatus={profile.availabilityStatus}
              bookedHours={profile.bookedHours}
              bookedAt={profile.bookedAt}
              bookedUntil={profile.bookedUntil}
            />
          </div>
          <span className="text-[11px] font-medium text-[#FFD4E0]/80">
            Views: <strong className="text-white">{profile.viewsCount ?? 0}</strong>
          </span>
        </div>

        <p className="mt-1.5 text-[11px] text-[#FFD4E0]/85">{statusMeta.note}</p>

        <div className="mt-2.5 flex flex-wrap gap-2 text-xs text-[#FFE4EC]">
          <span className="rounded-full border border-white/15 bg-black/40 px-3 py-1 font-semibold">
            Short Time: ₦{profile.shortTimePriceNgn.toLocaleString()}
          </span>
          <span className="rounded-full border border-white/15 bg-black/40 px-3 py-1 font-semibold">
            Overnight: ₦{profile.overnightPriceNgn.toLocaleString()}
          </span>
          <span className="rounded-full border border-white/15 bg-black/40 px-3 py-1 font-medium text-[#FFD4E0]">
            Media: {approvedMediaCount} approved
            {pendingMediaCount > 0 ? ` • ${pendingMediaCount} pending` : ''}
            {rejectedMediaCount > 0 ? ` • ${rejectedMediaCount} rejected` : ''}
          </span>
        </div>
      </div>

      {/* Strictly Confidential Admin-Only Dossier */}
      <div className="rounded-2xl border border-[#F43F6E]/55 bg-[#1B050D]/90 p-4 shadow-xl sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-white/12 pb-3">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#F43F6E]/50 bg-[#E11D48]/25 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.09em] text-[#FFE4EC]">
              <Lock className="h-3 w-3 text-[#FF85A2]" />
              Admin Eyes Only • Confidential Dossier
            </div>
            <p className="mt-1 text-[11px] text-[#FFD4E0]/80">
              All private identity, contact, address, and emergency details below are strictly restricted to Administrators and never shown to customers or peer Roses.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {profile.status !== 'approved' && (
              <button
                type="button"
                disabled={Boolean(busyAction)}
                onClick={() => runAdminAction('approve', 'Approve & publish profile')}
                className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
              >
                {busyAction === 'approve' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                Approve &amp; Publish
              </button>
            )}
            {profile.status === 'approved' && (
              <button
                type="button"
                disabled={Boolean(busyAction)}
                onClick={() => runAdminAction('suspend', 'Suspend profile')}
                className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/45 bg-amber-950/60 px-3 py-1.5 text-[11px] font-semibold text-amber-200 transition hover:bg-amber-900/70 disabled:opacity-50"
              >
                {busyAction === 'suspend' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <PauseCircle className="h-3.5 w-3.5" />
                )}
                Suspend
              </button>
            )}
            {profile.status === 'suspended' && (
              <button
                type="button"
                disabled={Boolean(busyAction)}
                onClick={() => runAdminAction('reactivate', 'Reactivate profile')}
                className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
              >
                {busyAction === 'reactivate' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <PlayCircle className="h-3.5 w-3.5" />
                )}
                Reactivate
              </button>
            )}
            <Link
              href="/admin/profiles"
              className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-white/20"
            >
              <Edit3 className="h-3 w-3" />
              Manage All Roses
            </Link>
            <button
              type="button"
              disabled={Boolean(busyAction)}
              onClick={() => setConfirmingDelete((v) => !v)}
              className="inline-flex items-center gap-1 rounded-full border border-rose-400/55 bg-rose-950/75 px-3 py-1.5 text-[11px] font-semibold text-rose-200 transition hover:bg-rose-800 hover:text-white disabled:opacity-50"
            >
              <Trash2 className="h-3 w-3" />
              Delete &amp; Revoke Access
            </button>
          </div>
        </div>

        {confirmingDelete && (
          <div className="mt-3 rounded-xl border border-rose-400/60 bg-rose-950/80 p-3.5 text-xs text-rose-100">
            <p className="font-bold text-white">
              Permanently delete {profile.nickname}&apos;s profile and revoke her access?
            </p>
            <p className="mt-1 text-[11px] text-rose-200/90">
              This deletes her profile, application, private details, and uploaded photos, immediately terminates any active session, and marks{' '}
              <strong className="text-white">{confidential.email}</strong> as revoked so she cannot sign in or re-register.
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busyAction === 'delete'}
                onClick={handleDeleteAndRevoke}
                className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-3.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-rose-500 disabled:opacity-50"
              >
                {busyAction === 'delete' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" />
                )}
                Yes, Permanently Delete &amp; Revoke
              </button>
              <button
                type="button"
                disabled={busyAction === 'delete'}
                onClick={() => setConfirmingDelete(false)}
                className="rounded-full border border-white/25 bg-black/30 px-3.5 py-1.5 text-[11px] font-semibold text-white hover:bg-white/15"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {confidential.pendingChangesSummary && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/45 bg-amber-950/45 p-3">
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-amber-200">
                Pending Profile Edit Awaiting Admin Approval
              </p>
              <p className="mt-0.5 text-xs text-amber-100">
                {confidential.pendingChangesSummary}
              </p>
            </div>
            <button
              type="button"
              disabled={Boolean(busyAction)}
              onClick={() => runAdminAction('approve_changes', 'Approve profile changes')}
              className="rounded-full bg-emerald-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              Approve Changes
            </button>
          </div>
        )}

        <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {/* Email */}
          <div className="rounded-xl border border-white/12 bg-black/35 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.07em] text-[#FF9AB5]">
                <Mail className="h-3 w-3" />
                Authorised Email
              </span>
              {confidential.email && (
                <button
                  type="button"
                  onClick={() => copyValue('email', confidential.email)}
                  className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#FFD4E0] hover:text-white"
                >
                  {copiedField === 'email' ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-400" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      Copy
                    </>
                  )}
                </button>
              )}
            </div>
            <p className="mt-1 break-all text-xs font-semibold text-white">
              {confidential.email || 'Not set'}
            </p>
            <p className="mt-0.5 text-[11px] text-[#FFD4E0]/75">
              Invite status: {confidential.authorisedStatus.replace(/_/g, ' ')}
            </p>
          </div>

          {/* Legal & Account Name + DOB */}
          <div className="rounded-xl border border-white/12 bg-black/35 p-3">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.07em] text-[#FF9AB5]">
              <User className="h-3 w-3" />
              Legal Name &amp; Date of Birth
            </span>
            <p className="mt-1 text-xs font-semibold text-white">
              {legalFullName || confidential.accountFullName || 'Not submitted yet'}
            </p>
            <p className="mt-0.5 text-[11px] text-[#FFD4E0]/80">
              DOB: <strong className="text-white">{confidential.dateOfBirth || 'Pending'}</strong>
              {confidential.accountFullName && legalFullName && confidential.accountFullName !== legalFullName
                ? ` • Account: ${confidential.accountFullName}`
                : ''}
            </p>
          </div>

          {/* Private Phone Number */}
          <div className="rounded-xl border border-white/12 bg-black/35 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.07em] text-[#FF9AB5]">
                <Phone className="h-3 w-3" />
                Private Phone Number
              </span>
              {confidential.phoneNumber && (
                <button
                  type="button"
                  onClick={() => copyValue('phone', confidential.phoneNumber)}
                  className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#FFD4E0] hover:text-white"
                >
                  {copiedField === 'phone' ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-400" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      Copy
                    </>
                  )}
                </button>
              )}
            </div>
            <p className="mt-1 text-xs font-semibold text-white">
              {confidential.phoneNumber || 'Not submitted yet'}
            </p>
            {confidential.phoneNumber && (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <a
                  href={`tel:${confidential.phoneNumber}`}
                  className="rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[10px] font-semibold text-white hover:bg-white/20"
                >
                  Call Rose
                </a>
                {whatsappHref && (
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-full border border-emerald-400/40 bg-emerald-950/60 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-200 hover:bg-emerald-900/70"
                  >
                    WhatsApp
                  </a>
                )}
              </div>
            )}
          </div>

          {/* Residential Address */}
          <div className="rounded-xl border border-white/12 bg-black/35 p-3">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.07em] text-[#FF9AB5]">
              <MapPin className="h-3 w-3" />
              Residential Address
            </span>
            <p className="mt-1 text-xs font-semibold text-white">
              {confidential.residentialAddress || 'Not submitted yet'}
            </p>
            <p className="mt-0.5 text-[11px] text-[#FFD4E0]/75">
              Public Area: {profile.generalLocation} ({profile.lga}, {profile.state})
            </p>
          </div>

          {/* Emergency Contact */}
          <div className="rounded-xl border border-white/12 bg-black/35 p-3">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.07em] text-[#FF9AB5]">
              <ShieldCheck className="h-3 w-3" />
              Emergency Contact
            </span>
            <p className="mt-1 text-xs font-semibold text-white">
              {confidential.emergencyContactName
                ? `${confidential.emergencyContactName}${
                    confidential.emergencyContactRelationship
                      ? ` (${confidential.emergencyContactRelationship})`
                      : ''
                  }`
                : 'Not submitted yet'}
            </p>
            <p className="mt-0.5 text-[11px] text-[#FFD4E0]/85">
              Phone:{' '}
              {confidential.emergencyContactPhone ? (
                <a
                  href={`tel:${confidential.emergencyContactPhone}`}
                  className="font-semibold text-white underline decoration-white/40"
                >
                  {confidential.emergencyContactPhone}
                </a>
              ) : (
                'Pending'
              )}
            </p>
          </div>

          {/* Identity Document & Legal Consents */}
          <div className="rounded-xl border border-white/12 bg-black/35 p-3">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.07em] text-[#FF9AB5]">
              <FileCheck2 className="h-3 w-3" />
              Identity Document &amp; Consents
            </span>
            <p className="mt-1 text-xs font-semibold text-white">
              {confidential.idDocumentType || 'No ID type recorded yet'}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              {confidential.hasIdDocumentFile ? (
                <a
                  href={`/api/admin/private-document/${encodeURIComponent(profile.userId)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-full bg-[#E11D48] px-2.5 py-0.5 text-[10px] font-semibold text-white hover:bg-[#F43F6E]"
                >
                  <BadgeCheck className="h-3 w-3" />
                  Inspect ID Document ↗
                </a>
              ) : (
                <span className="text-[11px] text-[#FFD4E0]/70">
                  No ID file uploaded yet
                </span>
              )}
              <span className="text-[10px] text-[#FFD4E0]/80">
                • Consents: {confidential.allConsentsSigned ? 'All 6 Signed' : 'Pending'}
              </span>
            </div>
          </div>
        </div>

        {(confidential.inviteNotes ||
          confidential.adminNotes ||
          confidential.correctionNotes ||
          confidential.registeredAt) && (
          <div className="mt-3 rounded-xl border border-white/10 bg-black/25 p-3 text-[11px] text-[#FFD4E0]/85 space-y-1">
            {confidential.inviteNotes && (
              <p>
                <strong className="text-white">Authorisation Note:</strong>{' '}
                {confidential.inviteNotes}
              </p>
            )}
            {confidential.adminNotes && (
              <p>
                <strong className="text-white">Admin Review Note:</strong>{' '}
                {confidential.adminNotes}
              </p>
            )}
            {confidential.correctionNotes && (
              <p>
                <strong className="text-amber-200">Correction Note:</strong>{' '}
                {confidential.correctionNotes}
              </p>
            )}
            <p className="text-[10px] text-[#FFD4E0]/65">
              Account Created:{' '}
              {confidential.registeredAt
                ? new Date(confidential.registeredAt).toLocaleString('en-NG')
                : '—'}
              {confidential.submittedAt
                ? ` • Application Submitted: ${new Date(confidential.submittedAt).toLocaleString('en-NG')}`
                : ''}
              {profile.approvedAt
                ? ` • Approved: ${new Date(profile.approvedAt).toLocaleString('en-NG')}`
                : ''}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
