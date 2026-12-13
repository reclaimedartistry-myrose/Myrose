'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  BadgeCheck,
  CheckCircle2,
  Edit3,
  Eye,
  Lock,
  MapPin,
  PauseCircle,
  Phone,
  PlayCircle,
  ShieldAlert,
  Trash2,
  X,
} from '@/components/PremiumIcons';
import { AdminNav } from '@/components/AdminNav';
import { snapshotSignedVault } from '@/components/VaultPersistenceSync';
import { showActionToast } from '@/components/ActionToast';

interface PendingPhotoItem {
  id: string;
  photo_url: string;
  poster_url?: string | null;
  media_type: 'image' | 'video' | string;
  approval_status: string;
}

interface ProfileRow {
  application_id: string;
  user_id: string;
  profile_id: string;
  nickname: string;
  age: number;
  general_location: string;
  short_time_price_ngn?: number;
  overnight_price_ngn?: number;
  short_bio: string;
  primary_photo_url: string;
  profile_status: string;
  application_status?: string;
  authorised_status?: string;
  invite_notes?: string | null;
  email: string;
  full_name?: string;
  legal_first_name?: string;
  legal_last_name?: string;
  date_of_birth?: string;
  phone_number?: string;
  residential_address?: string;
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
  emergency_contact_relationship?: string;
  id_document_type?: string;
  has_id_document?: boolean;
  change_request_status?: string | null;
  change_request_summary?: string | null;
  change_request_json?: string | null;
  pending_photo_count?: number;
  pending_photos?: PendingPhotoItem[];
}

interface ReportRow {
  id: string;
  category: string;
  description: string;
  status: string;
  reporter_email: string | null;
  reported_nickname: string | null;
  reported_profile_id: string | null;
  created_at: string;
}

type AdminFilterTab = 'all' | 'approved' | 'in_progress' | 'inactive';

function statusPillClasses(status: string): string {
  switch (status) {
    case 'approved':
      return 'bg-emerald-600 text-white';
    case 'awaiting_registration':
      return 'bg-sky-700 text-white';
    case 'pending_review':
    case 'draft':
    case 'corrections_requested':
      return 'bg-amber-600 text-white';
    case 'rejected':
    case 'suspended':
      return 'bg-rose-700 text-white';
    default:
      return 'bg-charcoal text-white';
  }
}

function statusPillLabel(status: string): string {
  if (status === 'awaiting_registration') return 'Awaiting Sign-In';
  return status.replace(/_/g, ' ');
}

export default function AdminProfileManagementPage() {
  const router = useRouter();
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterTab, setFilterTab] = useState<AdminFilterTab>('all');

  const [editing, setEditing] = useState<ProfileRow | null>(null);
  const [editNickname, setEditNickname] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editBio, setEditBio] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingTarget, setDeletingTarget] = useState<ProfileRow | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const loadAll = async () => {
    const [appRes, repRes] = await Promise.all([
      fetch('/api/admin/applications?scope=profiles', { cache: 'no-store' }),
      fetch('/api/admin/reports', { cache: 'no-store' }),
    ]);
    if (appRes.status === 403 || appRes.status === 401) {
      router.push('/admin/login');
      return;
    }
    const appData = await appRes.json();
    const repData = await repRes.json();
    setProfiles(appData.applications || []);
    setReports(repData.reports || []);
    setLoading(false);
  };

  useEffect(() => {
    void loadAll();
    const onRestored = () => {
      void loadAll();
    };
    window.addEventListener('myrose:vault-restored', onRestored);
    return () => window.removeEventListener('myrose:vault-restored', onRestored);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredProfiles = useMemo(() => {
    if (filterTab === 'approved') {
      return profiles.filter((p) => p.profile_status === 'approved');
    }
    if (filterTab === 'in_progress') {
      return profiles.filter((p) =>
        ['awaiting_registration', 'draft', 'pending_review', 'corrections_requested'].includes(
          p.profile_status
        )
      );
    }
    if (filterTab === 'inactive') {
      return profiles.filter((p) => ['rejected', 'suspended'].includes(p.profile_status));
    }
    return profiles;
  }, [profiles, filterTab]);

  const handleReviewProfileChanges = async (
    row: ProfileRow,
    decision: 'approve_changes' | 'reject_changes'
  ) => {
    const targetId = row.application_id || row.profile_id || row.user_id;
    const res = await fetch(`/api/admin/applications/${encodeURIComponent(targetId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: decision }),
    });
    const data = await res.json();
    if (res.ok) {
      void snapshotSignedVault('admin_master');
      showActionToast({
        tone: decision === 'approve_changes' ? 'success' : 'warning',
        title:
          decision === 'approve_changes'
            ? `Approved ${row.nickname}'s profile changes`
            : `Declined ${row.nickname}'s requested changes`,
        detail: data.message,
      });
    } else {
      showActionToast({
        tone: 'danger',
        title: 'Unable to review profile changes',
        detail: data.error,
      });
    }
    loadAll();
  };

  const handleApproveProfile = async (row: ProfileRow) => {
    const targetId = row.application_id || row.profile_id || row.user_id;
    const res = await fetch(`/api/admin/applications/${encodeURIComponent(targetId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'approve' }),
    });
    const data = await res.json();
    if (res.ok) {
      void snapshotSignedVault('admin_master');
      showActionToast({
        tone: 'success',
        title: `${row.nickname} approved & published`,
        detail: data.message || 'Her profile is now live on Discovery.',
      });
    } else {
      showActionToast({
        tone: 'danger',
        title: 'Unable to approve profile',
        detail: data.error,
      });
    }
    loadAll();
  };

  const toggleSuspend = async (row: ProfileRow) => {
    const targetId = row.application_id || row.profile_id || row.user_id;
    const action = row.profile_status === 'approved' ? 'suspend' : 'reactivate';
    const res = await fetch(`/api/admin/applications/${encodeURIComponent(targetId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    });
    if (res.ok) {
      void snapshotSignedVault('admin_master');
      showActionToast({
        tone: action === 'suspend' ? 'danger' : 'success',
        title: action === 'suspend' ? 'Account suspended' : 'Account reactivated',
        detail:
          action === 'suspend'
            ? `${row.nickname} has been suspended and removed from public discovery.`
            : `${row.nickname} has been reactivated and restored to discovery.`,
      });
    } else {
      showActionToast({
        tone: 'danger',
        title: 'Unable to update account status',
      });
    }
    loadAll();
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    const targetId = editing.application_id || editing.profile_id || editing.user_id;
    const res = await fetch(`/api/admin/applications/${encodeURIComponent(targetId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'edit_profile',
        profileUpdates: {
          nickname: editNickname,
          generalLocation: editLocation,
          shortBio: editBio,
        },
      }),
    });
    setSaving(false);
    setEditing(null);
    if (res.ok) {
      void snapshotSignedVault('admin_master');
      showActionToast({
        tone: 'success',
        title: 'Member profile updated successfully',
        detail: `${editNickname}'s live profile details have been saved.`,
      });
    }
    loadAll();
  };

  const handleDeleteAndRevoke = async () => {
    if (!deletingTarget) return;
    setDeletingBusy(true);
    const targetId =
      deletingTarget.application_id || deletingTarget.profile_id || deletingTarget.user_id;
    const res = await fetch(`/api/admin/applications/${encodeURIComponent(targetId)}`, {
      method: 'DELETE',
    });
    const data = await res.json();
    setDeletingBusy(false);

    if (!res.ok) {
      showActionToast({
        tone: 'danger',
        title: 'Unable to delete profile & revoke access',
        detail: data.error,
      });
      return;
    }

    const removedNickname = deletingTarget.nickname;
    const removedEmail = deletingTarget.email;
    setDeletingTarget(null);
    void snapshotSignedVault('admin_master');
    showActionToast({
      tone: 'warning',
      title: `${removedNickname} deleted & access revoked`,
      detail: `${removedEmail} has been permanently removed from MY ROSE.`,
    });
    loadAll();
  };

  const resolveReport = async (reportId: string, status: 'resolved' | 'dismissed') => {
    const res = await fetch('/api/admin/reports', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reportId, status }),
    });
    if (res.ok) {
      showActionToast({
        tone: status === 'resolved' ? 'success' : 'info',
        title: status === 'resolved' ? 'Safety report resolved' : 'Safety report dismissed',
      });
    }
    loadAll();
  };

  return (
    <div>
      <AdminNav />

      <div className="mx-auto max-w-6xl px-3.5 pb-24 pt-6 sm:px-6 sm:pb-12 sm:pt-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold leading-tight text-charcoal sm:text-3xl">
              Authorised Rose Profiles &amp; Confidential Directory
            </h1>
            <p className="mt-1 text-xs text-charcoal-secondary sm:text-sm">
              Every authorised Rose and 100% of her private identity, contact, address, and emergency details — strictly visible ONLY to Administrators.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F43F6E]/45 bg-[#260711] px-3 py-1.5 text-xs font-semibold text-[#FFE4EC]">
            <Lock className="h-3.5 w-3.5 text-[#FF85A2]" />
            Admin Eyes Only ({profiles.length} Authorised)
          </span>
        </div>

        {/* Status Filter Pills */}
        <div className="mt-5 flex flex-wrap gap-2">
          {[
            { id: 'all' as const, label: `All Authorised (${profiles.length})` },
            {
              id: 'approved' as const,
              label: `Approved & Live (${profiles.filter((p) => p.profile_status === 'approved').length})`,
            },
            {
              id: 'in_progress' as const,
              label: `Awaiting / Draft (${
                profiles.filter((p) =>
                  ['awaiting_registration', 'draft', 'pending_review', 'corrections_requested'].includes(
                    p.profile_status
                  )
                ).length
              })`,
            },
            {
              id: 'inactive' as const,
              label: `Rejected / Suspended (${
                profiles.filter((p) => ['rejected', 'suspended'].includes(p.profile_status)).length
              })`,
            },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterTab(tab.id)}
              className={
                filterTab === tab.id
                  ? 'btn-burgundy px-4 py-1.5 text-xs'
                  : 'btn-outline-rose px-4 py-1.5 text-xs'
              }
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* All Authorised Rose Profiles Grid */}
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {loading ? (
            <p className="text-sm text-charcoal-secondary">Loading authorised Rose profiles...</p>
          ) : filteredProfiles.length === 0 ? (
            <div className="card-rose col-span-full p-8 text-center">
              <p className="text-sm font-semibold text-charcoal">
                No Authorised Rose Profiles in This Filter
              </p>
              <p className="mt-1 text-xs text-charcoal-secondary">
                Switch back to &ldquo;All Authorised&rdquo; or authorise a candidate email in Approved Emails.
              </p>
            </div>
          ) : (
            filteredProfiles.map((p) => {
              const hasPendingChanges =
                p.change_request_status === 'pending' ||
                Number(p.pending_photo_count || 0) > 0;
              let parsedChanges: Record<string, unknown> = {};
              if (p.change_request_json) {
                try {
                  parsedChanges = JSON.parse(p.change_request_json);
                } catch {}
              }
              const legalName = `${p.legal_first_name || ''} ${p.legal_last_name || ''}`.trim();
              const coverSrc = p.primary_photo_url || '/images/center-rose.webp?v=3';

              return (
                <div
                  key={p.profile_id || p.user_id}
                  className={`card-rose flex flex-col overflow-hidden ${
                    hasPendingChanges ? 'ring-2 ring-amber-400/70' : ''
                  }`}
                >
                  <Link
                    href={`/profiles/${p.profile_id}`}
                    className="group relative block aspect-[4/3] overflow-hidden bg-warmwhite-subtle"
                  >
                    <img
                      src={coverSrc}
                      alt={p.nickname}
                      decoding="async"
                      onError={(e) => {
                        e.currentTarget.src = '/images/center-rose.webp?v=3';
                      }}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    {hasPendingChanges && (
                      <span className="absolute left-3 top-3 rounded-full bg-amber-500 px-3 py-1 text-[11px] font-bold text-black shadow">
                        Changes Pending Approval
                      </span>
                    )}
                    <span
                      className={`absolute right-3 top-3 rounded-full px-3 py-1 text-xs font-semibold capitalize shadow ${statusPillClasses(
                        p.profile_status
                      )}`}
                    >
                      {statusPillLabel(p.profile_status)}
                    </span>
                  </Link>

                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="text-xl font-bold text-charcoal">
                          {p.nickname}, {p.age}
                        </h2>
                        <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-burgundy-700">
                          <MapPin className="h-3.5 w-3.5" />
                          {p.general_location}
                        </p>
                      </div>
                      <div className="text-right text-[11px] font-semibold text-[#FFE4EC]">
                        {p.short_time_price_ngn ? (
                          <p>₦{Number(p.short_time_price_ngn).toLocaleString()}</p>
                        ) : null}
                        {p.overnight_price_ngn ? (
                          <p className="text-[10px] text-charcoal-secondary">
                            / ₦{Number(p.overnight_price_ngn).toLocaleString()}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <p className="mt-2 line-clamp-2 text-xs text-charcoal-secondary">
                      {p.short_bio || 'Bio not entered by Rose yet.'}
                    </p>

                    {/* Admin-Only Confidential Dossier Summary */}
                    <div className="mt-3.5 rounded-2xl border border-[#F43F6E]/35 bg-[#1B050D]/85 p-3 text-[11px] text-[#FFE4EC] space-y-1">
                      <p className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.09em] text-[#FF9AB5]">
                        <Lock className="h-3 w-3" />
                        Confidential Details (Admin Only)
                      </p>
                      <p className="break-all">
                        <strong className="text-white">Email:</strong> {p.email}
                      </p>
                      <p>
                        <strong className="text-white">Legal Name:</strong>{' '}
                        {legalName || p.full_name || 'Pending'}
                        {p.date_of_birth ? ` • DOB: ${p.date_of_birth}` : ''}
                      </p>
                      <p className="flex flex-wrap items-center gap-1.5">
                        <strong className="inline-flex items-center gap-1 text-white">
                          <Phone className="h-3 w-3 text-[#FF9AB5]" />
                          Phone:
                        </strong>
                        {p.phone_number ? (
                          <a
                            href={`tel:${p.phone_number}`}
                            className="font-semibold text-white underline decoration-white/40"
                          >
                            {p.phone_number}
                          </a>
                        ) : (
                          <span className="text-[#FFD4E0]/70">Pending</span>
                        )}
                      </p>
                      {p.residential_address && (
                        <p>
                          <strong className="text-white">Address:</strong>{' '}
                          {p.residential_address}
                        </p>
                      )}
                      {p.emergency_contact_name && (
                        <p>
                          <strong className="text-white">Emergency:</strong>{' '}
                          {p.emergency_contact_name}
                          {p.emergency_contact_relationship
                            ? ` (${p.emergency_contact_relationship})`
                            : ''}
                          {p.emergency_contact_phone ? ` • ${p.emergency_contact_phone}` : ''}
                        </p>
                      )}
                      {(p.id_document_type || p.has_id_document) && (
                        <p className="flex flex-wrap items-center gap-2 pt-0.5">
                          <span>
                            <strong className="text-white">ID:</strong>{' '}
                            {p.id_document_type || 'Uploaded'}
                          </span>
                          {p.has_id_document && (
                            <a
                              href={`/api/admin/private-document/${encodeURIComponent(p.user_id)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-full bg-[#E11D48] px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-[#F43F6E]"
                            >
                              <BadgeCheck className="h-3 w-3" />
                              View ID ↗
                            </a>
                          )}
                        </p>
                      )}
                      {p.invite_notes && (
                        <p className="text-[#FFD4E0]/80">
                          <strong className="text-white">Invite Note:</strong> {p.invite_notes}
                        </p>
                      )}
                    </div>

                    {hasPendingChanges && (
                      <div className="mt-3 rounded-2xl border border-amber-400/45 bg-amber-950/60 p-3 text-xs text-amber-100">
                        <p className="font-bold text-amber-200">
                          Requested Profile Update:
                        </p>
                        <p className="mt-0.5 text-[11px] leading-relaxed">
                          {p.change_request_summary ||
                            `${p.pending_photo_count || 1} new media item(s) awaiting approval`}
                        </p>
                        {Boolean(
                          parsedChanges.nickname ||
                            parsedChanges.shortTimePriceNgn ||
                            parsedChanges.shortBio
                        ) && (
                          <div className="mt-2 space-y-0.5 rounded-xl bg-black/35 p-2 text-[11px] text-white/90">
                            {Boolean(parsedChanges.nickname) && (
                              <p>
                                <strong>Nickname:</strong> {String(parsedChanges.nickname)}
                              </p>
                            )}
                            {Boolean(
                              parsedChanges.shortTimePriceNgn || parsedChanges.overnightPriceNgn
                            ) && (
                              <p>
                                <strong>Rates:</strong>{' '}
                                {parsedChanges.shortTimePriceNgn
                                  ? `Short ₦${Number(parsedChanges.shortTimePriceNgn).toLocaleString()}`
                                  : ''}{' '}
                                {parsedChanges.overnightPriceNgn
                                  ? `• Overnight ₦${Number(parsedChanges.overnightPriceNgn).toLocaleString()}`
                                  : ''}
                              </p>
                            )}
                            {Boolean(parsedChanges.shortBio) && (
                              <p className="line-clamp-2">
                                <strong>Bio:</strong> {String(parsedChanges.shortBio)}
                              </p>
                            )}
                          </div>
                        )}
                        {p.pending_photos && p.pending_photos.length > 0 && (
                          <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
                            {p.pending_photos.map((ph) => (
                              <div
                                key={ph.id}
                                className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-amber-300/50 bg-black"
                              >
                                {ph.media_type === 'video' ? (
                                  <video
                                    src={ph.photo_url}
                                    poster={ph.poster_url || undefined}
                                    muted
                                    playsInline
                                    preload="metadata"
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <img
                                    src={ph.photo_url}
                                    alt="Pending"
                                    className="h-full w-full object-cover"
                                  />
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                        <div className="mt-2.5 flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleReviewProfileChanges(p, 'approve_changes')}
                            className="inline-flex flex-1 items-center justify-center gap-1 rounded-full bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-emerald-500"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Approve Changes
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReviewProfileChanges(p, 'reject_changes')}
                            className="inline-flex flex-1 items-center justify-center gap-1 rounded-full border border-rose-400/50 bg-rose-950/75 px-3 py-1.5 text-[11px] font-bold text-rose-200 transition hover:bg-rose-900"
                          >
                            <X className="h-3.5 w-3.5" />
                            Decline
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="mt-auto pt-4 space-y-2">
                      <Link
                        href={`/profiles/${p.profile_id}`}
                        className="btn-burgundy flex w-full items-center justify-center gap-1.5 py-2 text-xs"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        View Full Profile &amp; Dossier
                      </Link>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(p);
                            setEditNickname(p.nickname);
                            setEditLocation(p.general_location);
                            setEditBio(p.short_bio);
                          }}
                          className="btn-outline-rose flex-1 py-2 text-xs"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </button>

                        {p.profile_status === 'approved' ? (
                          <button
                            type="button"
                            onClick={() => toggleSuspend(p)}
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-rose-950/60 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-900/65"
                          >
                            <PauseCircle className="h-3.5 w-3.5" />
                            Suspend
                          </button>
                        ) : p.profile_status === 'suspended' ? (
                          <button
                            type="button"
                            onClick={() => toggleSuspend(p)}
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-emerald-950/55 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-900/60"
                          >
                            <PlayCircle className="h-3.5 w-3.5" />
                            Reactivate
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleApproveProfile(p)}
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Approve &amp; Publish
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => setDeletingTarget(p)}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-rose-400/50 bg-rose-950/70 px-3 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-800 hover:text-white"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete Profile &amp; Revoke Access
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Customer Reports & Moderation Records */}
        <div className="card-rose mt-10 p-6">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-burgundy-700" />
            <h2 className="text-2xl font-bold text-charcoal">
              Customer Reports &amp; Moderation Queue ({reports.length})
            </h2>
          </div>

          {reports.length === 0 ? (
            <p className="mt-3 text-xs text-charcoal-secondary">
              No moderation reports have been filed.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-white/10">
              {reports.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-start justify-between gap-4 py-4 text-xs"
                >
                  <div className="max-w-xl">
                    <span className="rounded-full bg-burgundy-50 px-2.5 py-0.5 font-semibold text-burgundy-700">
                      {r.category}
                    </span>
                    {r.reported_nickname && (
                      <span className="ml-2 font-semibold text-charcoal">
                        Reported Profile: {r.reported_nickname}
                      </span>
                    )}
                    <p className="mt-2 text-sm text-charcoal">{r.description}</p>
                    <p className="mt-1 text-charcoal-muted">
                      Filed by {r.reporter_email || 'Visitor'} on{' '}
                      {new Date(r.created_at).toLocaleString()} • Status:{' '}
                      <strong className="uppercase">{r.status}</strong>
                    </p>
                  </div>

                  {r.status === 'open' && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => resolveReport(r.id, 'resolved')}
                        className="inline-flex items-center gap-1 rounded-full bg-emerald-700 px-3.5 py-2 font-semibold text-white"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Mark Resolved
                      </button>
                      <button
                        type="button"
                        onClick={() => resolveReport(r.id, 'dismissed')}
                        className="btn-outline-rose py-1.5 text-xs"
                      >
                        Dismiss
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Edit Profile Modal */}
      {editing && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/55 p-4"
        >
          <div className="w-full max-w-md rounded-3xl bg-[#22060F]/85 p-6 shadow-rose-lg">
            <div className="flex items-center justify-between">
              <h3 className="text-2xl font-bold text-charcoal">
                Edit {editing.nickname}&apos;s Public Profile
              </h3>
              <button type="button" onClick={() => setEditing(null)}>
                <X className="h-5 w-5 text-charcoal-muted" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-charcoal-secondary">
                  Nickname
                </label>
                <input
                  type="text"
                  value={editNickname}
                  onChange={(e) => setEditNickname(e.target.value)}
                  className="input-rose"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-charcoal-secondary">
                  General Location
                </label>
                <input
                  type="text"
                  value={editLocation}
                  onChange={(e) => setEditLocation(e.target.value)}
                  className="input-rose"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-charcoal-secondary">
                  Short Biography
                </label>
                <textarea
                  rows={3}
                  value={editBio}
                  onChange={(e) => setEditBio(e.target.value)}
                  className="input-rose"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="btn-outline-rose text-xs"
                >
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn-burgundy text-xs">
                  {saving ? 'Saving...' : 'Save Updates'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete & Revoke Confirmation Modal */}
      {deletingTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <div className="w-full max-w-md rounded-3xl border border-rose-400/45 bg-[#1E050D] p-6 shadow-2xl">
            <h3 className="text-xl font-bold text-white">
              Delete {deletingTarget.nickname} &amp; Revoke Access?
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#FFD4E0]">
              This will permanently delete{' '}
              <strong className="text-white">{deletingTarget.nickname}</strong>&apos;s profile, application, private details, and uploaded photos, immediately end any active session, and revoke{' '}
              <strong className="font-mono text-white">{deletingTarget.email}</strong> so she cannot sign in or re-register.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={deletingBusy}
                onClick={() => setDeletingTarget(null)}
                className="btn-outline-rose px-4 py-2 text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingBusy}
                onClick={handleDeleteAndRevoke}
                className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-rose-500 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {deletingBusy ? 'Deleting & Revoking...' : 'Confirm Delete & Revoke'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
