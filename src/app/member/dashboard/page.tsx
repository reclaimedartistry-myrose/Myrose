import { redirect } from 'next/navigation';
import { getAuthContext } from '@/lib/auth';
import {
  expireElapsedMemberBookings,
  getDb,
  getPendingProfileChangeRequest,
  listAgentMessagesForMember,
  listBookingsForMember,
  repairApprovedProfilesIntegrity,
} from '@/lib/db';
import {
  clampOvernightPrice,
  clampShortTimePrice,
  getLiveRoseAvailability,
} from '@/lib/booking-pricing';
import { RoseMemberDashboardClient } from '@/components/RoseMemberDashboardClient';

function parseArrayJson(raw: unknown): string[] {
  if (!raw || typeof raw !== 'string') return [];
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.map(String) : [];
  } catch {
    return [];
  }
}

export default async function MemberDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const sp = await searchParams;
  const ctx = await getAuthContext();
  if (!ctx.user) {
    redirect('/login?next=/member/dashboard');
  }
  if (ctx.user.role !== 'member') {
    if (ctx.isAdmin) redirect('/admin');
    redirect('/account');
  }

  const db = getDb();
  repairApprovedProfilesIntegrity(db);
  expireElapsedMemberBookings(db);

  const profileRow = db
    .prepare(`SELECT * FROM member_profiles WHERE user_id = ? LIMIT 1`)
    .get(ctx.user.id) as Record<string, unknown> | undefined;

  const appRow = db
    .prepare(`SELECT * FROM profile_applications WHERE user_id = ? LIMIT 1`)
    .get(ctx.user.id) as Record<string, unknown> | undefined;

  const photoRows = db
    .prepare(
      `SELECT * FROM member_photos WHERE user_id = ? ORDER BY is_primary DESC, display_order ASC`
    )
    .all(ctx.user.id) as Array<Record<string, unknown>>;

  const bookings = listBookingsForMember(ctx.user.id);
  const agentMessages = listAgentMessagesForMember(ctx.user.id);

  const pendingChange = getPendingProfileChangeRequest(ctx.user.id, db);
  const status =
    profileRow?.status === 'approved' || appRow?.status === 'approved'
      ? 'approved'
      : String(appRow?.status || profileRow?.status || 'draft');
  const initialTab = sp.tab === 'profile' ? 'profile' : 'overview';

  const shortTimePriceNgn = clampShortTimePrice(
    profileRow?.short_time_price_ngn ?? profileRow?.price_tag_ngn
  );
  const overnightPriceNgn = clampOvernightPrice(profileRow?.overnight_price_ngn);
  const liveAvail = getLiveRoseAvailability({
    availabilityStatus: profileRow?.availability_status
      ? String(profileRow.availability_status)
      : 'available',
    bookedHours:
      profileRow?.booked_hours !== null && profileRow?.booked_hours !== undefined
        ? Number(profileRow.booked_hours)
        : null,
    bookedAt: profileRow?.booked_at ? String(profileRow.booked_at) : null,
    bookedUntil: profileRow?.booked_until ? String(profileRow.booked_until) : null,
  });

  const profileData = {
    id: String(profileRow?.id || ''),
    nickname: String(profileRow?.nickname || ctx.user.fullName),
    age: Math.max(18, Number(profileRow?.age || 21)),
    generalLocation: String(profileRow?.general_location || 'Uyo, Akwa Ibom'),
    state: String(profileRow?.state || 'Akwa Ibom'),
    lga: String(profileRow?.lga || 'Uyo'),
    priceTagNgn: shortTimePriceNgn,
    shortTimePriceNgn,
    overnightPriceNgn,
    availabilityStatus: liveAvail.status,
    bookedHours: liveAvail.bookedHours,
    bookedAt: liveAvail.bookedAt,
    bookedUntil: liveAvail.bookedUntil,
    viewsCount: Number(profileRow?.views_count || 0),
    shortBio: String(profileRow?.short_bio || ''),
    aboutMe: String(profileRow?.about_me || ''),
    personality: String(profileRow?.personality || ''),
    connectionPreference: String(profileRow?.connection_preference || ''),
    interests: parseArrayJson(profileRow?.interests_json),
    hobbies: parseArrayJson(profileRow?.hobbies_json),
    languages: parseArrayJson(profileRow?.languages_json),
    primaryPhotoUrl: String(profileRow?.primary_photo_url || ''),
    status,
  };

  const mediaItems = photoRows.map((p, idx) => ({
    id: String(p.id),
    photoUrl: String(p.photo_url),
    posterUrl: p.poster_url ? String(p.poster_url) : null,
    mediaType: (p.media_type === 'video' ? 'video' : 'image') as 'image' | 'video',
    fileSizeBytes: Number(p.file_size_bytes || 0),
    isPrimary: Number(p.is_primary) === 1,
    approvalStatus: String(p.approval_status || 'pending') as
      | 'pending'
      | 'approved'
      | 'rejected',
    displayOrder: Number(p.display_order ?? idx),
  }));

  return (
    <RoseMemberDashboardClient
      userId={ctx.user.id}
      initialTab={initialTab}
      profile={profileData}
      pendingChangeSummary={pendingChange?.summaryText || null}
      initialMedia={mediaItems}
      initialBookings={bookings}
      initialAgentMessages={agentMessages}
    />
  );
}
