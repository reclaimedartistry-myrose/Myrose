'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  Crown,
  History,
  Lock,
  MapPin,
  ShieldAlert,
  User,
} from '@/components/PremiumIcons';
import { MembershipCountdown } from '@/components/MembershipCountdown';
import { showActionToast } from '@/components/ActionToast';
import { NIGERIAN_LOCATIONS } from '@/lib/locations-data';
import type { ActiveMembershipInfo, SessionUser } from '@/lib/types';

interface BlockedItem {
  id: string;
  blocked_profile_id: string;
  nickname: string;
  general_location: string;
  created_at: string;
}

export default function CustomerAccountPage() {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [activeMembership, setActiveMembership] = useState<ActiveMembershipInfo | null>(null);
  const [blocks, setBlocks] = useState<BlockedItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [fullName, setFullName] = useState('');
  const [preferredLocation, setPreferredLocation] = useState('Uyo, Akwa Ibom');
  const [gender, setGender] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchAccount = async () => {
    const res = await fetch('/api/account');
    if (res.status === 401) {
      router.push('/login?next=/account');
      return;
    }
    const data = (await res.json()) as {
      user: SessionUser;
      activeMembership: ActiveMembershipInfo | null;
      blocks: BlockedItem[];
    };
    if (data.user?.role === 'member') {
      router.replace('/member/dashboard');
      return;
    }
    setUser(data.user);
    setActiveMembership(data.activeMembership);
    setBlocks(data.blocks || []);
    setFullName(data.user.fullName);
    setPreferredLocation(data.user.preferredLocation);
    setGender(data.user.gender || 'Male');
    setDateOfBirth(data.user.dateOfBirth || '');
    setLoading(false);
  };

  useEffect(() => {
    fetchAccount();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);

    const res = await fetch('/api/account', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName,
        preferredLocation,
        gender,
        dateOfBirth: dateOfBirth || undefined,
        currentPassword: currentPassword || undefined,
        newPassword: newPassword || undefined,
      }),
    });

    const data = (await res.json()) as { ok?: boolean; error?: string };
    setSaving(false);
    if (!res.ok || !data.ok) {
      setError(data.error || 'Could not update account.');
      return;
    }
    setCurrentPassword('');
    setNewPassword('');
    setMessage('Your account settings have been saved.');
    showActionToast({
      tone: 'success',
      title: 'Account settings saved successfully',
    });
    fetchAccount();
  };

  const handleUnblock = async (profileId: string) => {
    await fetch('/api/blocks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profileId, action: 'unblock' }),
    });
    showActionToast({
      tone: 'info',
      title: 'Profile unblocked',
    });
    fetchAccount();
  };

  if (loading) {
    return <div className="mx-auto max-w-4xl px-4 py-16 text-center text-sm">Loading your account...</div>;
  }

  return (
    <div className="mx-auto max-w-4xl px-3.5 pb-24 pt-6 sm:px-6 sm:pb-12 sm:pt-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <span className="text-xs font-semibold uppercase tracking-widest text-burgundy-700">
            Account &amp; Membership
          </span>
          <h1 className="mt-1 truncate text-2xl font-bold text-charcoal sm:text-3xl">
            Hello, {user?.fullName}
          </h1>
        </div>

        <div className="flex flex-wrap gap-2 self-start sm:self-auto">
          <Link href="/account/bookings" className="btn-burgundy text-xs">
            <span>My Rose Bookings</span>
          </Link>
          <Link href="/account/memberships" className="btn-outline-rose text-xs">
            <History className="h-4 w-4 shrink-0" />
            <span>Payment History</span>
          </Link>
        </div>
      </div>

      {/* Membership Banner */}
      <div className="mt-5 rounded-3xl border border-burgundy-200 bg-[#22060F]/85 p-5 shadow-rose sm:mt-6 sm:p-7">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-burgundy-700">
              <Crown className="h-4 w-4 shrink-0" />
              Daily Discovery Membership
            </div>
            {activeMembership ? (
              <>
                <h2 className="mt-1 text-xl font-bold text-charcoal sm:text-2xl">
                  24-Hour Discovery Pass Active
                </h2>
                <p className="mt-1 text-xs text-charcoal-secondary">
                  Expires on {new Date(activeMembership.expiresAt).toLocaleString()}
                </p>
              </>
            ) : (
              <>
                <h2 className="mt-1 text-xl font-bold text-charcoal sm:text-2xl">
                  No Active Daily Pass
                </h2>
                <p className="mt-1 text-xs text-charcoal-secondary">
                  Unlock 24-hour access to browse all approved profiles in {preferredLocation}.
                </p>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {activeMembership && <MembershipCountdown expiresAt={activeMembership.expiresAt} />}
            <Link
              href={activeMembership ? '/discover' : '/membership/paywall'}
              className="btn-burgundy"
            >
              {activeMembership ? 'Browse Roses' : 'Unlock 24h Pass'}
            </Link>
            {activeMembership && (
              <Link href="/membership/paywall" className="btn-outline-rose">
                Renew Pass
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Verification Status Badges */}
      <div className="mt-5 grid grid-cols-1 gap-3.5 sm:mt-6 sm:grid-cols-2 sm:gap-4">
        <div className="card-rose flex items-center justify-between gap-3 p-4">
          <div className="flex min-w-0 items-center gap-3">
            <CheckCircle2
              className={`h-5 w-5 shrink-0 ${user?.emailVerified ? 'text-emerald-300' : 'text-amber-500'}`}
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-charcoal">Email Verification</p>
              <p className="truncate text-xs text-charcoal-secondary">{user?.email}</p>
            </div>
          </div>
          {user?.emailVerified ? (
            <span className="shrink-0 whitespace-nowrap rounded-full bg-emerald-950/55 px-3 py-1 text-xs font-semibold text-emerald-300">
              Verified
            </span>
          ) : (
            <Link
              href="/verify-email"
              className="shrink-0 whitespace-nowrap text-xs font-semibold text-burgundy-700 underline"
            >
              Verify Now
            </Link>
          )}
        </div>

        <div className="card-rose flex items-center justify-between gap-3 p-4">
          <div className="flex min-w-0 items-center gap-3">
            <CheckCircle2
              className={`h-5 w-5 shrink-0 ${user?.ageVerified ? 'text-emerald-300' : 'text-amber-500'}`}
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-charcoal">18+ Adult Verification</p>
              <p className="truncate text-xs text-charcoal-secondary">
                {user?.dateOfBirth ? `DOB: ${user.dateOfBirth}` : 'Required before browsing'}
              </p>
            </div>
          </div>
          <span
            className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${
              user?.ageVerified
                ? 'bg-emerald-950/55 text-emerald-300'
                : 'bg-amber-950/55 text-amber-300'
            }`}
          >
            {user?.ageVerified ? '18+ Confirmed' : 'Pending DOB'}
          </span>
        </div>
      </div>

      {/* Profile & Security Form */}
      <form onSubmit={handleSaveProfile} className="card-rose mt-6 p-6 sm:p-8">
        <div className="flex items-center gap-2 text-sm font-semibold text-charcoal">
          <User className="h-4 w-4 text-burgundy-700" />
          Personal &amp; Discovery Preferences
        </div>

        {message && (
          <div className="mt-4 rounded-xl border border-emerald-400/30 bg-emerald-950/55 px-4 py-3 text-xs text-emerald-200">
            {message}
          </div>
        )}
        {error && (
          <div className="mt-4 rounded-xl border border-rose-400/30 bg-rose-950/60 px-4 py-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
              Full Name
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="input-rose"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
              Preferred Discovery Location
            </label>
            <select
              value={preferredLocation}
              onChange={(e) => setPreferredLocation(e.target.value)}
              className="input-rose"
            >
              {NIGERIAN_LOCATIONS.map((l) => (
                <option key={l.id} value={`${l.town}, ${l.state}`}>
                  {l.town}, {l.state}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
              Date of Birth (18+)
            </label>
            <input
              type="date"
              value={dateOfBirth}
              onChange={(e) => setDateOfBirth(e.target.value)}
              className="input-rose"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
              Gender
            </label>
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value)}
              className="input-rose"
            >
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Non-binary">Non-binary</option>
              <option value="Prefer not to say">Prefer not to say</option>
            </select>
          </div>
        </div>

        <div className="mt-6 border-t border-white/14 pt-6">
          <div className="flex items-center gap-2 text-sm font-semibold text-charcoal">
            <Lock className="h-4 w-4 text-burgundy-700" />
            Change Password (Optional)
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Current password"
              className="input-rose"
            />
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password (min 8 chars)"
              className="input-rose"
            />
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button type="submit" disabled={saving} className="btn-burgundy">
            {saving ? 'Saving Changes...' : 'Save Account Settings'}
          </button>
        </div>
      </form>

      {/* Blocked Profiles Management */}
      <div className="card-rose mt-6 p-6 sm:p-8">
        <div className="flex items-center gap-2 text-sm font-semibold text-charcoal">
          <ShieldAlert className="h-4 w-4 text-burgundy-700" />
          Blocked Profiles ({blocks.length})
        </div>
        {blocks.length === 0 ? (
          <p className="mt-2 text-xs text-charcoal-secondary">
            You have not blocked any profiles. Blocked profiles are hidden from your discovery feed.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-white/10">
            {blocks.map((b) => (
              <li key={b.id} className="flex items-center justify-between py-3 text-sm">
                <div>
                  <span className="font-semibold text-charcoal">{b.nickname}</span>
                  <span className="ml-2 inline-flex items-center gap-1 text-xs text-charcoal-muted">
                    <MapPin className="h-3 w-3" />
                    {b.general_location}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleUnblock(b.blocked_profile_id)}
                  className="text-xs font-semibold text-burgundy-700 hover:underline"
                >
                  Unblock
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
