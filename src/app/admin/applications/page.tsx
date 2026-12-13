'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  CheckCircle2,
  Eye,
  FileWarning,
  Lock,
  PauseCircle,
  PlayCircle,
  Trash2,
  X,
  XCircle,
} from '@/components/PremiumIcons';
import { AdminNav } from '@/components/AdminNav';
import { snapshotSignedVault } from '@/components/VaultPersistenceSync';
import { showActionToast } from '@/components/ActionToast';
import type { PrivateMemberDetails } from '@/lib/types';

interface ApplicationSummary {
  application_id: string;
  user_id: string;
  profile_id: string;
  application_status: string;
  profile_status: string;
  email: string;
  full_name: string;
  nickname: string;
  age: number;
  general_location: string;
  primary_photo_url: string;
  photo_count: number;
  submitted_at: string | null;
}

interface InspectedBundle {
  application: Record<string, unknown>;
  profile: Record<string, unknown>;
  privateDetails: PrivateMemberDetails | null;
  photos: Array<{
    id: string;
    photo_url: string;
    is_primary: number;
    approval_status: string;
  }>;
}

function AdminApplicationsContent() {
  const router = useRouter();
  const sp = useSearchParams();
  const rawInitialStatus = sp.get('status') || 'queue';
  const initialStatus =
    rawInitialStatus === 'approved' || rawInitialStatus === 'suspended' || rawInitialStatus === 'all'
      ? 'queue'
      : rawInitialStatus;
  const initialInspect = sp.get('inspect');

  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [applications, setApplications] = useState<ApplicationSummary[]>([]);
  const [awaitingList, setAwaitingList] = useState<
    Array<{ id: string; email: string; notes: string; created_at: string; profile_id?: string | null }>
  >([]);
  const [loading, setLoading] = useState(true);

  const [inspected, setInspected] = useState<InspectedBundle | null>(null);
  const [decisionNotes, setDecisionNotes] = useState('');
  const [acting, setActing] = useState(false);
  const [confirmDeleteTarget, setConfirmDeleteTarget] = useState<{
    id: string;
    label: string;
    email: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [queueBanner, setQueueBanner] = useState<{
    tone: 'success' | 'warning' | 'danger';
    text: string;
  } | null>(null);

  const loadList = useCallback(async () => {
    const res = await fetch(
      `/api/admin/applications?status=${encodeURIComponent(statusFilter)}`,
      { cache: 'no-store' }
    );
    if (res.status === 403 || res.status === 401) {
      router.push('/admin/login');
      return;
    }
    const data = await res.json();
    setApplications(data.applications || []);
    setAwaitingList(data.awaitingRegistration || []);
    setLoading(false);
  }, [router, statusFilter]);

  useEffect(() => {
    void loadList();
    const onRestored = () => {
      void loadList();
    };
    window.addEventListener('myrose:vault-restored', onRestored);
    return () => window.removeEventListener('myrose:vault-restored', onRestored);
  }, [loadList]);

  const openInspector = useCallback(async (appId: string) => {
    setFeedback(null);
    setDecisionNotes('');
    const res = await fetch(`/api/admin/applications/${encodeURIComponent(appId)}`);
    if (res.ok) {
      const data = await res.json();
      if (
        String(data?.application?.status) === 'approved' ||
        String(data?.profile?.status) === 'approved'
      ) {
        showActionToast({
          tone: 'info',
          title: 'Account is already approved',
          detail: 'Approved profiles are managed in Profile Management.',
        });
        router.push('/admin/profiles');
        return;
      }
      setInspected(data);
    }
  }, [router]);

  useEffect(() => {
    if (initialInspect) {
      openInspector(initialInspect);
    }
  }, [initialInspect, openInspector]);

  const performAction = async (
    action:
      | 'approve'
      | 'reject'
      | 'request_corrections'
      | 'suspend'
      | 'reactivate'
      | 'remove_photo'
      | 'approve_photo',
    photoId?: string
  ) => {
    if (!inspected) return;
    setActing(true);
    setFeedback(null);

    const appId = String(inspected.application.id);
    const memberLabel = String(
      inspected.profile?.nickname || inspected.application?.full_name || 'Applicant'
    );
    const res = await fetch(`/api/admin/applications/${encodeURIComponent(appId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action,
        notes: decisionNotes,
        photoId,
      }),
    });
    const data = await res.json();
    setActing(false);

    if (!res.ok) {
      const errMsg = data.error || 'Action failed.';
      setFeedback(errMsg);
      showActionToast({ tone: 'danger', title: 'Action could not be completed', detail: errMsg });
      return;
    }

    if (action === 'approve') {
      void snapshotSignedVault('admin_master');
      // Immediately close inspector and remove from approval queue permanently!
      setInspected(null);
      setApplications((prev) => prev.filter((item) => item.application_id !== appId));
      setQueueBanner({
        tone: 'success',
        text: `${memberLabel} has been approved and published! Her account will no longer appear in the approval queue.`,
      });
      showActionToast({
        tone: 'success',
        title: 'Account approved successfully',
        detail: `${memberLabel} is now live on MY ROSE and moved to Profile Management.`,
      });
      await loadList();
      return;
    }

    if (action === 'reject') {
      setInspected(null);
      setQueueBanner({
        tone: 'danger',
        text: `${memberLabel}'s application was declined and the applicant has been notified.`,
      });
      showActionToast({
        tone: 'danger',
        title: 'Application declined',
        detail: `${memberLabel} has been notified of the decision.`,
      });
      await loadList();
      return;
    }

    if (action === 'request_corrections') {
      setInspected(null);
      setQueueBanner({
        tone: 'warning',
        text: `Correction instructions sent to ${memberLabel}.`,
      });
      showActionToast({
        tone: 'warning',
        title: 'Corrections requested',
        detail: `${memberLabel} has been asked to update and resubmit.`,
      });
      await loadList();
      return;
    }

    if (action === 'suspend') {
      setInspected(null);
      showActionToast({
        tone: 'danger',
        title: 'Account suspended',
        detail: `${memberLabel} has been suspended from discovery.`,
      });
      await loadList();
      return;
    }

    if (action === 'reactivate') {
      setInspected(null);
      showActionToast({
        tone: 'success',
        title: 'Account reactivated',
        detail: `${memberLabel} has been restored to discovery.`,
      });
      await loadList();
      return;
    }

    if (action === 'approve_photo') {
      showActionToast({ tone: 'success', title: 'Photograph approved' });
    } else if (action === 'remove_photo') {
      showActionToast({ tone: 'warning', title: 'Photograph removed' });
    }

    setFeedback(`Action "${action.replace('_', ' ')}" applied.`);
    await openInspector(appId);
    await loadList();
  };

  const handleConfirmDeleteAndRevoke = async () => {
    if (!confirmDeleteTarget) return;
    setDeleting(true);
    const res = await fetch(
      `/api/admin/applications/${encodeURIComponent(confirmDeleteTarget.id)}?reason=${encodeURIComponent(
        decisionNotes || 'Application rejected and access revoked'
      )}`,
      { method: 'DELETE' }
    );
    const data = await res.json();
    setDeleting(false);

    if (!res.ok) {
      const errMsg = data.error || 'Could not delete member and revoke access.';
      showActionToast({ tone: 'danger', title: 'Delete & Revoke Failed', detail: errMsg });
      return;
    }

    const removedLabel = confirmDeleteTarget.label;
    const removedEmail = confirmDeleteTarget.email;
    setConfirmDeleteTarget(null);
    setInspected(null);
    void snapshotSignedVault('admin_master');
    setQueueBanner({
      tone: 'danger',
      text: `${removedLabel} (${removedEmail}) has been permanently deleted and her access has been revoked.`,
    });
    showActionToast({
      tone: 'warning',
      title: 'Profile deleted & access revoked',
      detail: `${removedEmail} can no longer access MY ROSE.`,
    });
    await loadList();
  };

  const statusTabs = [
    { key: 'queue', label: 'Approval Queue' },
    { key: 'pending_review', label: 'Pending Review' },
    { key: 'corrections_requested', label: 'Corrections Requested' },
    { key: 'draft', label: 'Drafts' },
    { key: 'awaiting_registration', label: 'Awaiting Sign-In' },
    { key: 'rejected', label: 'Declined' },
    { key: 'all', label: 'All Unapproved' },
  ];

  return (
    <div>
      <AdminNav />

      <div className="mx-auto max-w-6xl px-3.5 pb-24 pt-6 sm:px-6 sm:pb-12 sm:pt-8">
        <h1 className="text-xl font-bold leading-tight text-charcoal sm:text-3xl">
          Member Application Queue
        </h1>
        <p className="mt-1 text-sm text-charcoal-secondary">
          Review unapproved applications, verify Section B confidential residential records, approve
          photographs, or request corrections. Once approved, accounts move permanently to{' '}
          <Link href="/admin/profiles" className="font-semibold text-[#FDA4BA] underline">
            Profile Management
          </Link>
          .
        </p>

        {queueBanner && (
          <div
            className={`mt-4 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-medium sm:text-sm ${
              queueBanner.tone === 'success'
                ? 'border-emerald-400/40 bg-emerald-950/60 text-emerald-100'
                : queueBanner.tone === 'danger'
                  ? 'border-rose-400/40 bg-rose-950/60 text-rose-100'
                  : 'border-amber-400/40 bg-amber-950/60 text-amber-100'
            }`}
          >
            <span>{queueBanner.text}</span>
            <button
              type="button"
              onClick={() => setQueueBanner(null)}
              className="rounded-full border border-white/15 bg-black/25 p-1 text-white/80 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Status Filter Pills */}
        <div className="mt-6 flex flex-wrap items-center gap-2">
          {statusTabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setStatusFilter(t.key)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                statusFilter === t.key
                  ? 'border-burgundy-700 bg-burgundy-700 text-white'
                  : 'border-white/18 bg-[#22060F]/85 text-charcoal-secondary hover:border-burgundy-300'
              }`}
            >
              {t.label}
            </button>
          ))}
          <Link
            href="/admin/profiles"
            className="ml-auto rounded-full border border-emerald-400/35 bg-emerald-950/45 px-3.5 py-1.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-900/55"
          >
            Approved &amp; Suspended Profiles →
          </Link>
        </div>

        {/* Status 1: Awaiting Registration View */}
        {statusFilter === 'awaiting_registration' ? (
          <div className="card-rose mt-6 p-6">
            <h2 className="text-xl font-bold text-charcoal">
              Pre-Approved Emails Awaiting Account Creation ({awaitingList.length})
            </h2>
            {awaitingList.length === 0 ? (
              <p className="mt-3 text-xs text-charcoal-secondary">
                No unused pre-approved emails right now.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-white/10 text-sm">
                {awaitingList.map((item) => (
                  <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <div>
                      <span className="font-mono text-xs font-semibold text-charcoal">
                        {item.email}
                      </span>
                      <span className="ml-3 text-xs text-charcoal-secondary">
                        {item.notes || ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-charcoal-muted">
                        Invited {new Date(item.created_at).toLocaleDateString()}
                      </span>
                      {item.profile_id && (
                        <Link
                          href={`/profiles/${item.profile_id}`}
                          className="btn-burgundy py-1.5 px-3 text-xs"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View Profile
                        </Link>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <div className="card-rose mt-6 overflow-hidden">
            {loading ? (
              <p className="p-6 text-sm text-charcoal-secondary">Loading applications...</p>
            ) : applications.length === 0 ? (
              <p className="p-8 text-center text-sm text-charcoal-secondary">
                No member applications match this status filter.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-warmwhite-subtle text-xs uppercase text-charcoal-secondary">
                    <tr>
                      <th className="px-5 py-3">Member</th>
                      <th className="px-5 py-3">Location</th>
                      <th className="px-5 py-3">Photos</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Review</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {applications.map((app) => (
                      <tr key={app.application_id}>
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            {app.primary_photo_url ? (
                              <img
                                src={app.primary_photo_url}
                                alt=""
                                className="h-11 w-11 rounded-xl object-cover"
                              />
                            ) : (
                              <div className="h-11 w-11 rounded-xl bg-warmwhite-subtle" />
                            )}
                            <div>
                              <p className="font-semibold text-charcoal">
                                {app.nickname || app.full_name}, {app.age}
                              </p>
                              <p className="font-mono text-xs text-charcoal-muted">{app.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-4 text-xs text-charcoal-secondary">
                          {app.general_location}
                        </td>
                        <td className="px-5 py-4 text-xs tabular-nums text-charcoal-secondary">
                          {app.photo_count} uploaded
                        </td>
                        <td className="px-5 py-4">
                          <span className="rounded-full bg-warmwhite-subtle px-3 py-1 text-xs font-semibold capitalize text-charcoal">
                            {app.application_status.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-right">
                          <div className="inline-flex flex-wrap items-center justify-end gap-2">
                            {app.profile_id && (
                              <Link
                                href={`/profiles/${app.profile_id}`}
                                className="btn-outline-rose py-2 text-xs"
                              >
                                View Profile
                              </Link>
                            )}
                            <button
                              type="button"
                              onClick={() => openInspector(app.application_id)}
                              className="btn-burgundy py-2 text-xs"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              Inspect Application
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDeleteTarget({
                                  id: app.application_id || app.profile_id || app.user_id,
                                  label: app.nickname || app.full_name || app.email,
                                  email: app.email,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-full border border-rose-400/45 bg-rose-950/65 px-3 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-800 hover:text-white"
                              title="Delete profile & revoke access"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete &amp; Revoke
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Full Application & Private Details Inspector Modal */}
      {inspected && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 overflow-y-auto bg-charcoal/60 p-4 backdrop-blur-sm"
        >
          <div className="mx-auto my-8 max-w-4xl rounded-3xl border border-white/14 bg-[#22060F]/85 p-6 shadow-rose-lg sm:p-8">
            <div className="flex items-start justify-between gap-4 border-b border-white/14 pb-4">
              <div>
                <span className="text-xs font-semibold uppercase tracking-widest text-burgundy-700">
                  Confidential Application Review • Status:{' '}
                  {String(inspected.application.status).toUpperCase()}
                </span>
                <h2 className="mt-1 text-3xl font-bold text-charcoal">
                  {String(inspected.profile?.nickname || 'Applicant')} ({String(inspected.application.email)})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setInspected(null)}
                className="rounded-full p-2 text-charcoal-muted hover:bg-warmwhite-subtle hover:text-charcoal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {feedback && (
              <div className="mt-4 rounded-xl border border-emerald-400/30 bg-emerald-950/55 px-4 py-3 text-xs font-medium text-emerald-100">
                {feedback}
              </div>
            )}

            <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
              {/* Public Profile Info */}
              <div className="rounded-2xl border border-white/14 bg-warmwhite p-5 text-xs">
                <h3 className="text-lg font-bold text-charcoal">
                  Section A &amp; C: Public Profile Data
                </h3>
                <dl className="mt-3 space-y-2">
                  <div>
                    <dt className="text-charcoal-muted">Public Nickname &amp; Age:</dt>
                    <dd className="font-semibold text-charcoal">
                      {String(inspected.profile?.nickname)}, {Number(inspected.profile?.age)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-charcoal-muted">General Location:</dt>
                    <dd className="font-semibold text-charcoal">
                      {String(inspected.profile?.general_location)} (LGA: {String(inspected.profile?.lga)})
                    </dd>
                  </div>
                  <div>
                    <dt className="text-charcoal-muted">Short Bio:</dt>
                    <dd className="text-charcoal">{String(inspected.profile?.short_bio || '—')}</dd>
                  </div>
                  <div>
                    <dt className="text-charcoal-muted">About Me:</dt>
                    <dd className="whitespace-pre-line text-charcoal">
                      {String(inspected.profile?.about_me || '—')}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-charcoal-muted">Personality &amp; Connection:</dt>
                    <dd className="text-charcoal">
                      {String(inspected.profile?.personality)} •{' '}
                      {String(inspected.profile?.connection_preference)}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Strictly Restricted Private Residential Info */}
              <div className="rounded-2xl border border-burgundy-200 bg-burgundy-50/40 p-5 text-xs">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-burgundy-900">
                    Section B: Private Residential &amp; Identity
                  </h3>
                  <Lock className="h-4 w-4 text-burgundy-700" />
                </div>
                {inspected.privateDetails ? (
                  <dl className="mt-3 space-y-2">
                    <div>
                      <dt className="text-charcoal-muted">Legal Full Name:</dt>
                      <dd className="font-semibold text-charcoal">
                        {inspected.privateDetails.legalFirstName}{' '}
                        {inspected.privateDetails.legalLastName}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-charcoal-muted">Date of Birth:</dt>
                      <dd className="font-semibold text-charcoal">
                        {inspected.privateDetails.dateOfBirth || '—'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-charcoal-muted">Residential Address:</dt>
                      <dd className="font-semibold text-charcoal">
                        {inspected.privateDetails.residentialAddress || '—'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-charcoal-muted">Private Telephone:</dt>
                      <dd className="font-mono font-semibold text-charcoal">
                        {inspected.privateDetails.phoneNumber || '—'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-charcoal-muted">Emergency Contact:</dt>
                      <dd className="text-charcoal">
                        {inspected.privateDetails.emergencyContactName} (
                        {inspected.privateDetails.emergencyContactRelationship}) —{' '}
                        {inspected.privateDetails.emergencyContactPhone}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-charcoal-muted">Identity Document:</dt>
                      <dd className="mt-1">
                        {inspected.privateDetails.idDocumentStoragePath ? (
                          <a
                            href={`/api/admin/private-document/${encodeURIComponent(inspected.privateDetails.userId)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-full bg-burgundy-700 px-3 py-1 text-[11px] font-semibold text-white hover:bg-burgundy-800"
                          >
                            <Eye className="h-3 w-3" />
                            Inspect {inspected.privateDetails.idDocumentType || 'ID Document'}
                          </a>
                        ) : (
                          <span className="text-charcoal-muted">Not uploaded yet</span>
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-charcoal-muted">Section D Consents:</dt>
                      <dd className="font-semibold text-emerald-300">
                        {inspected.privateDetails.consentTermsPrivacy
                          ? 'All 6 explicit consents confirmed'
                          : 'Incomplete consents'}
                      </dd>
                    </div>
                  </dl>
                ) : (
                  <p className="mt-2 text-charcoal-muted">No private details submitted yet.</p>
                )}
              </div>
            </div>

            {/* Uploaded Photographs Moderation */}
            <div className="mt-6">
              <h3 className="text-lg font-bold text-charcoal">
                Uploaded Photographs ({inspected.photos.length})
              </h3>
              <div className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-4">
                {inspected.photos.map((ph) => (
                  <div
                    key={ph.id}
                    className="overflow-hidden rounded-2xl border border-white/14 bg-warmwhite"
                  >
                    <img
                      src={ph.photo_url}
                      alt=""
                      className="aspect-[4/5] w-full object-cover"
                    />
                    <div className="space-y-1.5 p-2.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold capitalize text-charcoal">
                          {ph.approval_status}
                        </span>
                        {ph.is_primary === 1 && (
                          <span className="rounded bg-burgundy-50 px-1.5 py-0.5 text-[10px] font-bold text-burgundy-700">
                            Primary
                          </span>
                        )}
                      </div>
                      <div className="flex gap-1.5">
                        {ph.approval_status !== 'approved' && (
                          <button
                            type="button"
                            onClick={() => performAction('approve_photo', ph.id)}
                            className="flex-1 rounded-lg bg-emerald-600 py-1 text-[11px] font-semibold text-white"
                          >
                            Approve
                          </button>
                        )}
                        {ph.approval_status !== 'rejected' && (
                          <button
                            type="button"
                            onClick={() => performAction('remove_photo', ph.id)}
                            className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-rose-950/60 py-1 text-[11px] font-semibold text-rose-300"
                          >
                            <Trash2 className="h-3 w-3" />
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Administrator Decision Controls */}
            <div className="mt-6 border-t border-white/14 pt-5">
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                Reviewer Notes / Correction Instructions (Sent in member email when requesting corrections)
              </label>
              <textarea
                rows={2}
                value={decisionNotes}
                onChange={(e) => setDecisionNotes(e.target.value)}
                placeholder="Enter approval remarks, correction instructions, or suspension reason..."
                className="input-rose"
              />

              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                {String(inspected.profile?.status) !== 'approved' &&
                  String(inspected.application?.status) !== 'approved' && (
                    <>
                      <button
                        type="button"
                        disabled={acting}
                        onClick={() => performAction('approve')}
                        className="inline-flex items-center gap-1.5 rounded-full bg-emerald-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Approve &amp; Publish Profile
                      </button>

                      <button
                        type="button"
                        disabled={acting}
                        onClick={() => performAction('request_corrections')}
                        className="inline-flex items-center gap-1.5 rounded-full bg-amber-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-amber-700"
                      >
                        <FileWarning className="h-4 w-4" />
                        Request Corrections
                      </button>

                      <button
                        type="button"
                        disabled={acting}
                        onClick={() => performAction('reject')}
                        className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-red-700"
                      >
                        <XCircle className="h-4 w-4" />
                        Decline Application
                      </button>
                    </>
                  )}

                {String(inspected.profile?.status) === 'approved' && (
                  <button
                    type="button"
                    disabled={acting}
                    onClick={() => performAction('suspend')}
                    className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/40 bg-rose-950/60 px-4 py-2.5 text-xs font-semibold text-rose-300 hover:bg-rose-900/65"
                  >
                    <PauseCircle className="h-4 w-4" />
                    Suspend Profile
                  </button>
                )}

                {String(inspected.profile?.status) === 'suspended' && (
                  <button
                    type="button"
                    disabled={acting}
                    onClick={() => performAction('reactivate')}
                    className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-950/55 px-4 py-2.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-900/60"
                  >
                    <PlayCircle className="h-4 w-4" />
                    Reactivate Profile
                  </button>
                )}

                <button
                  type="button"
                  disabled={acting}
                  onClick={() =>
                    setConfirmDeleteTarget({
                      id: String(inspected.application?.id || inspected.profile?.id || ''),
                      label: String(
                        inspected.profile?.nickname ||
                          inspected.application?.full_name ||
                          inspected.application?.email ||
                          'Applicant'
                      ),
                      email: String(inspected.application?.email || ''),
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/60 bg-rose-950/80 px-4 py-2.5 text-xs font-bold text-rose-200 transition hover:bg-rose-700 hover:text-white"
                >
                  <Trash2 className="h-4 w-4" />
                  Delete &amp; Revoke Access
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {confirmDeleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4"
        >
          <div className="w-full max-w-md rounded-3xl border border-rose-400/45 bg-[#1E050D] p-6 shadow-2xl">
            <h3 className="text-xl font-bold text-white">
              Delete Profile &amp; Revoke Access?
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#FFD4E0]">
              This will permanently delete{' '}
              <strong className="text-white">{confirmDeleteTarget.label}</strong>&apos;s application, profile, confidential details, and uploaded photos, and revoke{' '}
              <strong className="font-mono text-white">{confirmDeleteTarget.email}</strong> so she cannot sign in or re-register.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDeleteTarget(null)}
                className="btn-outline-rose px-4 py-2 text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDeleteAndRevoke}
                className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-rose-500 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {deleting ? 'Deleting & Revoking...' : 'Confirm Delete & Revoke'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminApplicationsPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm">Loading...</div>}>
      <AdminApplicationsContent />
    </Suspense>
  );
}
