import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/auth';
import { expireElapsedMemberBookings, getDb, updateMemberAvailability } from '@/lib/db';
import { getLiveRoseAvailability } from '@/lib/booking-pricing';
import { flushToSupabase } from '@/lib/supabase/persistence';

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx.user || ctx.user.role !== 'member') {
    return NextResponse.json(
      { error: 'Only registered Rose Companion accounts can access availability controls.' },
      { status: 401 }
    );
  }

  const db = getDb();
  expireElapsedMemberBookings(db);
  const row = db
    .prepare(
      `SELECT availability_status, booked_hours, booked_at, booked_until
       FROM member_profiles WHERE user_id = ? LIMIT 1`
    )
    .get(ctx.user.id) as Record<string, unknown> | undefined;

  const live = getLiveRoseAvailability({
    availabilityStatus: row?.availability_status ? String(row.availability_status) : 'available',
    bookedHours:
      row?.booked_hours !== null && row?.booked_hours !== undefined
        ? Number(row.booked_hours)
        : null,
    bookedAt: row?.booked_at ? String(row.booked_at) : null,
    bookedUntil: row?.booked_until ? String(row.booked_until) : null,
  });

  return NextResponse.json({ ok: true, ...live });
}

export async function POST(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx.user || ctx.user.role !== 'member') {
    return NextResponse.json(
      { error: 'Only registered Rose Companion accounts can update availability.' },
      { status: 401 }
    );
  }

  const body = (await req.json()) as {
    status?: 'available' | 'booked';
    hours?: number | string;
  };

  if (body.status !== 'available' && body.status !== 'booked') {
    return NextResponse.json(
      { error: 'Please choose either Available or Booked.' },
      { status: 400 }
    );
  }

  let parsedHours = 2;
  if (body.status === 'booked') {
    parsedHours = Math.round(Number(String(body.hours ?? '').replace(/[^0-9.]/g, '')));
    if (!Number.isFinite(parsedHours) || parsedHours < 1 || parsedHours > 720) {
      return NextResponse.json(
        { error: 'Please choose how many hours you have been booked for (between 1 and 720 hours).' },
        { status: 400 }
      );
    }
  }

  const saved = updateMemberAvailability(ctx.user.id, {
    status: body.status,
    hours: parsedHours,
  });

  await flushToSupabase(['member_profiles']);

  const live = getLiveRoseAvailability(saved);

  return NextResponse.json({
    ok: true,
    availabilityStatus: live.status,
    bookedHours: live.bookedHours,
    bookedAt: live.bookedAt,
    bookedUntil: live.bookedUntil,
    statusLabel: live.statusLabel,
    notice: live.isAvailable
      ? 'Your profile is now marked Available for customer bookings.'
      : `Your profile now displays "${live.statusLabel}" and will automatically return to Available when the timer finishes.`,
  });
}
