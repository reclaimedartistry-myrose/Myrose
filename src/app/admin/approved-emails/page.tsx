'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Clock, Eye, MailPlus, Trash2, XCircle } from '@/components/PremiumIcons';
import { AdminNav } from '@/components/AdminNav';
import { snapshotSignedVault } from '@/components/VaultPersistenceSync';
import { showActionToast } from '@/components/ActionToast';
import type { ApprovedEmailRecord } from '@/lib/types';

export default function ApprovedEmailManagementPage() {
  const router = useRouter();
  const [emails, setEmails] = useState<ApprovedEmailRecord[]>([]);
  const [newEmail, setNewEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadEmails = async () => {
    const res = await fetch('/api/admin/approved-emails', { cache: 'no-store' });
    if (res.status === 403 || res.status === 401) {
      router.push('/admin/login');
      return;
    }
    const data = await res.json();
    setEmails(data.approvedEmails || []);
    setLoading(false);
  };

  useEffect(() => {
    void loadEmails();
    const onRestored = () => {
      void loadEmails();
    };
    window.addEventListener('myrose:vault-restored', onRestored);
    return () => window.removeEventListener('myrose:vault-restored', onRestored);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAddEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSubmitting(true);

    const res = await fetch('/api/admin/approved-emails', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: newEmail, notes }),
    });
    const data = await res.json();
    setSubmitting(false);

    if (!res.ok) {
      setError(data.error || 'Could not authorise email.');
      return;
    }

    setEmails(data.approvedEmails || []);
    void snapshotSignedVault('admin_master');
    setSuccess(
      data.upgradedExistingUser
        ? `${newEmail} has been upgraded directly to a Rose Member account and will open her profile on sign-in.`
        : `Authorisation active for ${newEmail}. She will be taken directly to her Rose Profile when she signs in.`
    );
    showActionToast({
      tone: 'success',
      title: 'Candidate email authorised successfully',
      detail: `${newEmail} will go straight to her Rose Profile on sign-in.`,
    });
    setNewEmail('');
    setNotes('');
  };

  const handleCopyInviteLink = async (inviteUrl?: string, email?: string) => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      showActionToast({
        tone: 'success',
        title: 'Direct Profile Sign-In link copied',
        detail: email ? `Share this link with ${email} for instant sign-in.` : 'Copied to clipboard.',
      });
    } catch {
      showActionToast({
        tone: 'info',
        title: 'Sign-In Link Ready',
        detail: inviteUrl,
      });
    }
  };

  const [confirmRevokeItem, setConfirmRevokeItem] = useState<ApprovedEmailRecord | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  const handleRevoke = async (item: ApprovedEmailRecord) => {
    setError(null);
    setRevokingId(item.id);
    const res = await fetch(`/api/admin/approved-emails?id=${encodeURIComponent(item.id)}`, {
      method: 'DELETE',
    });
    const data = await res.json();
    setRevokingId(null);
    setConfirmRevokeItem(null);
    if (!res.ok) {
      setError(data.error || 'Unable to revoke access.');
      return;
    }
    setEmails(data.approvedEmails || []);
    void snapshotSignedVault('admin_master');
    showActionToast({
      tone: 'warning',
      title: 'Profile deleted & access revoked',
      detail: `${item.email} has been permanently removed from MY ROSE.`,
    });
  };

  const handleReauthorise = async (email: string) => {
    setError(null);
    setSubmitting(true);
    const res = await fetch('/api/admin/approved-emails', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, notes: 'Re-authorised by administrator' }),
    });
    const data = await res.json();
    setSubmitting(false);
    if (!res.ok) {
      setError(data.error || 'Unable to re-authorise email.');
      return;
    }
    setEmails(data.approvedEmails || []);
    void snapshotSignedVault('admin_master');
    showActionToast({
      tone: 'success',
      title: 'Candidate email re-authorised',
      detail: `${email} now has a fresh profile shell and sign-in eligibility.`,
    });
  };

  return (
    <div>
      <AdminNav />

      <div className="mx-auto max-w-5xl px-3.5 pb-24 pt-6 sm:px-6 sm:pb-12 sm:pt-8">
        <h1 className="text-xl font-bold leading-tight text-charcoal sm:text-3xl">
          Approved Female Member Emails
        </h1>
        <p className="mt-1 text-sm text-charcoal-secondary">
          Only email addresses listed here can register a female member account on MY ROSE. Each
          authorised email can only be used once.
        </p>

        {/* Add Pre-Approved Email Form */}
        <form onSubmit={handleAddEmail} className="card-rose mt-6 p-6">
          <h2 className="text-xl font-bold text-charcoal">
            Authorise a New Candidate Email
          </h2>

          {error && (
            <div className="mt-3 rounded-xl border border-rose-400/30 bg-rose-950/60 px-4 py-3 text-xs text-rose-200">
              {error}
            </div>
          )}
          {success && (
            <div className="mt-3 rounded-xl border border-emerald-400/30 bg-emerald-950/55 px-4 py-3 text-xs text-emerald-200">
              {success}
            </div>
          )}

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="sm:col-span-5">
              <input
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="candidate@example.com"
                className="input-rose"
              />
            </div>
            <div className="sm:col-span-4">
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Internal note (e.g. Uyo referral)"
                className="input-rose"
              />
            </div>
            <div className="sm:col-span-3">
              <button
                type="submit"
                disabled={submitting}
                className="btn-burgundy h-full w-full py-3 text-xs"
              >
                <MailPlus className="h-4 w-4" />
                {submitting ? 'Authorising...' : 'Authorise & Invite'}
              </button>
            </div>
          </div>
        </form>

        {/* Approved Emails Ledger */}
        <div className="card-rose mt-8 overflow-hidden">
          <div className="border-b border-white/14 px-6 py-4">
            <h2 className="text-xl font-bold text-charcoal">
              Authorised Email Directory ({emails.length})
            </h2>
          </div>

          {loading ? (
            <p className="p-6 text-sm text-charcoal-secondary">Loading records...</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-warmwhite-subtle text-xs uppercase text-charcoal-secondary">
                  <tr>
                    <th className="px-6 py-3">Email Address</th>
                    <th className="px-6 py-3">Rose Profile</th>
                    <th className="px-6 py-3">Status</th>
                    <th className="px-6 py-3">Notes</th>
                    <th className="px-6 py-3">Added</th>
                    <th className="px-6 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {emails.map((item) => (
                    <tr key={item.id}>
                      <td className="px-6 py-3.5 font-mono text-xs text-charcoal">{item.email}</td>
                      <td className="px-6 py-3.5 text-xs">
                        {item.profileId ? (
                          <Link
                            href={`/profiles/${item.profileId}`}
                            className="inline-flex items-center gap-1.5 font-semibold text-[#FDA4BA] hover:text-white hover:underline"
                          >
                            <span>{item.profileNickname || 'Rose'}</span>
                            {item.profileStatus && (
                              <span className="rounded-full border border-white/15 bg-black/40 px-2 py-0.5 text-[10px] uppercase tracking-wider text-[#FFD4E0]">
                                {item.profileStatus === 'awaiting_registration'
                                  ? 'awaiting'
                                  : item.profileStatus.replace(/_/g, ' ')}
                              </span>
                            )}
                          </Link>
                        ) : (
                          <span className="text-charcoal-muted">—</span>
                        )}
                      </td>
                      <td className="px-6 py-3.5">
                        {item.status === 'registered' && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-950/55 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
                            <CheckCircle2 className="h-3 w-3" /> Registered
                          </span>
                        )}
                        {item.status === 'awaiting_registration' && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-950/55 px-2.5 py-0.5 text-xs font-semibold text-amber-200">
                            <Clock className="h-3 w-3" /> Awaiting Registration
                          </span>
                        )}
                        {item.status === 'revoked' && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-950/60 px-2.5 py-0.5 text-xs font-semibold text-rose-300">
                            <XCircle className="h-3 w-3" /> Revoked
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-3.5 text-xs text-charcoal-secondary">
                        {item.notes || '—'}
                      </td>
                      <td className="px-6 py-3.5 text-xs text-charcoal-muted">
                        {new Date(item.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-2">
                          {item.profileId && item.status !== 'revoked' && (
                            <Link
                              href={`/profiles/${item.profileId}`}
                              className="inline-flex items-center gap-1 rounded-full bg-[#E11D48] px-3 py-1 text-xs font-semibold text-white transition hover:bg-[#F43F6E]"
                            >
                              <Eye className="h-3 w-3" />
                              View Profile
                            </Link>
                          )}
                          {item.inviteUrl && item.status !== 'revoked' && (
                            <button
                              type="button"
                              onClick={() => handleCopyInviteLink(item.inviteUrl, item.email)}
                              className="inline-flex items-center gap-1 rounded-full border border-[#FF85A2]/30 bg-[#260711] px-3 py-1 text-xs font-semibold text-[#FFD4E0] transition hover:border-[#F43F6E] hover:text-white"
                            >
                              Copy Sign-In Link
                            </button>
                          )}
                          {item.status !== 'revoked' ? (
                            <button
                              type="button"
                              onClick={() => setConfirmRevokeItem(item)}
                              className="inline-flex items-center gap-1 rounded-full border border-rose-400/40 bg-rose-950/60 px-3 py-1 text-xs font-semibold text-rose-200 transition hover:bg-rose-800 hover:text-white"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete &amp; Revoke
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() => handleReauthorise(item.email)}
                              className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-950/55 px-3 py-1 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-800 hover:text-white"
                            >
                              <MailPlus className="h-3.5 w-3.5" />
                              Re-Authorise
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {confirmRevokeItem && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
        >
          <div className="w-full max-w-md rounded-3xl border border-rose-400/45 bg-[#1E050D] p-6 shadow-2xl">
            <h3 className="text-xl font-bold text-white">
              Delete Profile &amp; Revoke Access?
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#FFD4E0]">
              This will permanently delete{' '}
              <strong className="text-white">
                {confirmRevokeItem.profileNickname || confirmRevokeItem.email}
              </strong>
              &apos;s member profile, application, private details, and photos, and revoke{' '}
              <strong className="font-mono text-white">{confirmRevokeItem.email}</strong> so she can no longer sign in.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={Boolean(revokingId)}
                onClick={() => setConfirmRevokeItem(null)}
                className="btn-outline-rose px-4 py-2 text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={Boolean(revokingId)}
                onClick={() => handleRevoke(confirmRevokeItem)}
                className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-rose-500 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {revokingId ? 'Deleting & Revoking...' : 'Confirm Delete & Revoke'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
