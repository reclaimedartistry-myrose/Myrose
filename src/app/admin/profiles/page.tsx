'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  Edit3,
  MapPin,
  PauseCircle,
  PlayCircle,
  ShieldAlert,
  X,
} from '@/components/PremiumIcons';
import { AdminNav } from '@/components/AdminNav';
import { showActionToast } from '@/components/ActionToast';

interface ProfileRow {
  application_id: string;
  profile_id: string;
  nickname: string;
  age: number;
  general_location: string;
  short_bio: string;
  primary_photo_url: string;
  profile_status: string;
  email: string;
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

export default function AdminProfileManagementPage() {
  const router = useRouter();
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [editing, setEditing] = useState<ProfileRow | null>(null);
  const [editNickname, setEditNickname] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editBio, setEditBio] = useState('');
  const [saving, setSaving] = useState(false);

  const loadAll = async () => {
    const [appRes, repRes] = await Promise.all([
      fetch('/api/admin/applications?scope=profiles'),
      fetch('/api/admin/reports'),
    ]);
    if (appRes.status === 403 || appRes.status === 401) {
      router.push('/admin/login');
      return;
    }
    const appData = await appRes.json();
    const repData = await repRes.json();
    setProfiles(
      (appData.applications || []).filter((a: ProfileRow) =>
        ['approved', 'suspended'].includes(a.profile_status)
      )
    );
    setReports(repData.reports || []);
    setLoading(false);
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleSuspend = async (row: ProfileRow) => {
    const action = row.profile_status === 'approved' ? 'suspend' : 'reactivate';
    const res = await fetch(`/api/admin/applications/${encodeURIComponent(row.application_id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    });
    if (res.ok) {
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
    const res = await fetch(`/api/admin/applications/${encodeURIComponent(editing.application_id)}`, {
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
      showActionToast({
        tone: 'success',
        title: 'Member profile updated successfully',
        detail: `${editNickname}'s live profile details have been saved.`,
      });
    }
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
        <h1 className="text-xl font-bold leading-tight text-charcoal sm:text-3xl">
          Profile &amp; Moderation Management
        </h1>
        <p className="mt-1 text-xs text-charcoal-secondary sm:text-sm">
          Manage published profiles, suspend or reactivate members, edit authorised profile fields,
          and resolve customer reports.
        </p>

        {/* Published & Suspended Profiles Grid */}
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {loading ? (
            <p className="text-sm text-charcoal-secondary">Loading profiles...</p>
          ) : profiles.length === 0 ? (
            <div className="card-rose col-span-full p-8 text-center">
              <p className="text-sm font-semibold text-charcoal">
                No Approved or Suspended Profiles Yet
              </p>
              <p className="mt-1 text-xs text-charcoal-secondary">
                Once you approve an applicant in the Member Application Queue, her live profile
                appears here for ongoing moderation.
              </p>
            </div>
          ) : (
            profiles.map((p) => (
              <div key={p.profile_id} className="card-rose overflow-hidden">
                <div className="relative aspect-[4/3] bg-warmwhite-subtle">
                  {p.primary_photo_url && (
                    <img
                      src={p.primary_photo_url}
                      alt={p.nickname}
                      className="h-full w-full object-cover"
                    />
                  )}
                  <span
                    className={`absolute right-3 top-3 rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                      p.profile_status === 'approved'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-red-600 text-white'
                    }`}
                  >
                    {p.profile_status}
                  </span>
                </div>
                <div className="p-5">
                  <h2 className="text-2xl font-bold text-charcoal">
                    {p.nickname}, {p.age}
                  </h2>
                  <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-burgundy-700">
                    <MapPin className="h-3.5 w-3.5" />
                    {p.general_location}
                  </p>
                  <p className="mt-2 line-clamp-2 text-xs text-charcoal-secondary">{p.short_bio}</p>

                  <div className="mt-4 flex flex-wrap gap-2">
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

                    <button
                      type="button"
                      onClick={() => toggleSuspend(p)}
                      className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold ${
                        p.profile_status === 'approved'
                          ? 'bg-rose-950/60 text-rose-300 hover:bg-rose-900/65'
                          : 'bg-emerald-950/55 text-emerald-300 hover:bg-emerald-900/60'
                      }`}
                    >
                      {p.profile_status === 'approved' ? (
                        <>
                          <PauseCircle className="h-3.5 w-3.5" />
                          Suspend
                        </>
                      ) : (
                        <>
                          <PlayCircle className="h-3.5 w-3.5" />
                          Reactivate
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            ))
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
    </div>
  );
}
