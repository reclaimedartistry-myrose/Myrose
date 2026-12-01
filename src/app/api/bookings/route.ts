import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAuthContext } from '@/lib/auth';
import {
  getApprovedPublicProfileById,
  getDb,
  listAllBookingsForAdmin,
  listBookingsForCustomer,
  listBookingsForMember,
  markBookingMeetupCompleted,
} from '@/lib/db';
import {
  MAX_BOOKING_DAYS,
  MIN_BOOKING_DAYS,
  clampBookingDays,
  clampOvernightPrice,
  clampShortTimePrice,
  computeBookingPricing,
  formatBookingDurationType,
  getLiveRoseAvailability,
} from '@/lib/booking-pricing';
import { initializeBookingPaystackPayment } from '@/lib/paystack';
import { sanitizeText, signPayload } from '@/lib/security';
import { sendPlatformNotification } from '@/lib/email';

const createBookingSchema = z.object({
  profileId: z.string().min(3),
  bookingType: z.enum(['short_time', 'overnight']).optional().default('short_time'),
  bookingDays: z.coerce
    .number()
    .int('Number of days must be a whole number.')
    .min(MIN_BOOKING_DAYS, `Minimum booking duration is ${MIN_BOOKING_DAYS} day.`)
    .max(MAX_BOOKING_DAYS, `Maximum booking duration is ${MAX_BOOKING_DAYS} days.`)
    .optional()
    .default(1),
  meetingCity: z.string().min(2).max(120),
  meetingLocationDetails: z
    .string()
    .min(5, 'Please specify where the Rose should come and meet you.')
    .max(500),
  preferredDateTime: z.string().max(120).optional().default(''),
  customerEmail: z.string().email('Please provide a valid contact email address.'),
  customerPhone: z
    .string()
    .min(7, 'Please provide a valid phone number so the Rose can reach you.')
    .max(30),
  specialNotes: z.string().max(500).optional().default(''),
  paymentOption: z.enum(['pay_now', 'pay_on_arrival', 'pay_before_departure']),
});

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx.user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  if (ctx.isAdmin) {
    return NextResponse.json({ bookings: listAllBookingsForAdmin() });
  }
  if (ctx.user.role === 'member') {
    return NextResponse.json({ bookings: listBookingsForMember(ctx.user.id) });
  }
  return NextResponse.json({ bookings: listBookingsForCustomer(ctx.user.id) });
}

export async function POST(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx.user) {
    return NextResponse.json(
      { error: 'Please sign in first to book an approved Rose.' },
      { status: 401 }
    );
  }

  // Require active ₦3,000 24-hour membership pass (or admin preview)
  if (!ctx.activeMembership && !ctx.isAdmin) {
    return NextResponse.json(
      {
        error:
          'An active ₦3,000 24-Hour Discovery Pass is required before viewing and booking Roses.',
      },
      { status: 403 }
    );
  }

  const rawBody = await req.json();
  const parsed = createBookingSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Please check your booking details.' },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const profile = getApprovedPublicProfileById(data.profileId, ctx.user.id);
  if (!profile) {
    return NextResponse.json(
      { error: 'This Rose profile is unavailable or no longer active.' },
      { status: 404 }
    );
  }

  const liveAvail = getLiveRoseAvailability(profile);
  if (!liveAvail.isAvailable) {
    return NextResponse.json(
      {
        error: `${profile.nickname} is currently ${liveAvail.statusLabel}.`,
      },
      { status: 409 }
    );
  }

  const bookingDays = clampBookingDays(data.bookingDays);
  const unitPriceNgn =
    data.bookingType === 'overnight'
      ? clampOvernightPrice(profile.overnightPriceNgn)
      : clampShortTimePrice(profile.shortTimePriceNgn);
  const selectedBasePriceNgn = unitPriceNgn * bookingDays;

  const pricing = computeBookingPricing(selectedBasePriceNgn, data.paymentOption);
  const bookingId = crypto.randomUUID();
  const bookingCode = `MRB-${Date.now().toString(36).slice(-4).toUpperCase()}-${crypto
    .randomBytes(2)
    .toString('hex')
    .toUpperCase()}`;
  const nowIso = new Date().toISOString();

  const meetingCity = sanitizeText(data.meetingCity, 120);
  const meetingLocationDetails = sanitizeText(data.meetingLocationDetails, 500);
  const preferredDateTime = sanitizeText(data.preferredDateTime, 120) || null;
  const specialNotes = sanitizeText(data.specialNotes, 500) || null;
  const customerEmail = data.customerEmail.toLowerCase().trim();
  const customerPhone = sanitizeText(data.customerPhone, 30);
  const durationLabel = formatBookingDurationType(data.bookingType, bookingDays);

  const initialPaymentStatus =
    data.paymentOption === 'pay_now'
      ? 'pending_paystack'
      : data.paymentOption === 'pay_on_arrival'
        ? 'due_on_arrival'
        : 'due_before_departure';

  const initialBookingStatus =
    data.paymentOption === 'pay_now' ? 'awaiting_payment' : 'confirmed';

  const db = getDb();
  db.prepare(
    `INSERT INTO rose_bookings (
       id, booking_code, customer_user_id, customer_name, customer_email, customer_phone,
       profile_id, member_user_id, rose_nickname, booking_type, booking_days, meeting_city, meeting_location_details,
       preferred_date_time, special_notes, payment_option, base_price_ngn, surcharge_percent,
       surcharge_ngn, total_amount_ngn, company_commission_ngn, rose_earnings_ngn,
       payment_reference, payment_status, booking_status, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?)`
  ).run(
    bookingId,
    bookingCode,
    ctx.user.id,
    ctx.user.fullName,
    customerEmail,
    customerPhone,
    profile.id,
    profile.userId,
    profile.nickname,
    data.bookingType,
    bookingDays,
    meetingCity,
    meetingLocationDetails,
    preferredDateTime,
    specialNotes,
    data.paymentOption,
    pricing.basePriceNgn,
    pricing.surchargePercent,
    pricing.surchargeNgn,
    pricing.totalAmountNgn,
    pricing.companyCommissionNgn,
    pricing.roseEarningsNgn,
    initialPaymentStatus,
    initialBookingStatus,
    nowIso,
    nowIso
  );

  const bookingSnapshot = {
    id: bookingId,
    bookingCode,
    customerUserId: ctx.user.id,
    customerName: ctx.user.fullName,
    customerEmail,
    customerPhone,
    profileId: profile.id,
    memberUserId: profile.userId,
    roseNickname: profile.nickname,
    rosePhotoUrl: profile.primaryPhotoUrl,
    bookingType: data.bookingType,
    bookingDays,
    meetingCity,
    meetingLocationDetails,
    preferredDateTime,
    specialNotes,
    paymentOption: data.paymentOption,
    basePriceNgn: pricing.basePriceNgn,
    surchargePercent: pricing.surchargePercent,
    surchargeNgn: pricing.surchargeNgn,
    totalAmountNgn: pricing.totalAmountNgn,
    companyCommissionNgn: pricing.companyCommissionNgn,
    roseEarningsNgn: pricing.roseEarningsNgn,
    createdAt: nowIso,
  };

  const originUrl =
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, '') || req.nextUrl.origin;

  // Option 1: Pay Rose's exact price on site via Paystack (Auto 10% Company Split)
  if (data.paymentOption === 'pay_now') {
    const checkout = await initializeBookingPaystackPayment({
      userId: ctx.user.id,
      email: customerEmail,
      bookingId,
      bookingCode,
      roseNickname: profile.nickname,
      amountNgn: pricing.totalAmountNgn,
      companyCommissionNgn: pricing.companyCommissionNgn,
      roseEarningsNgn: pricing.roseEarningsNgn,
      bookingSnapshot,
      originUrl,
    });

    return NextResponse.json({
      ok: true,
      requiresPaystack: true,
      bookingCode,
      authorizationUrl: checkout.authorizationUrl,
      pricing,
      bookingDays,
    });
  }

  // Option 2 (+10% on arrival) & Option 3 (+15% before departure): confirm immediately
  const memberRow = db
    .prepare(`SELECT email FROM users WHERE id = ? LIMIT 1`)
    .get(profile.userId) as { email: string } | undefined;

  if (memberRow) {
    await sendPlatformNotification({
      userId: profile.userId,
      recipientEmail: memberRow.email,
      eventType: 'rose_booked',
      subject: `New ${durationLabel} Booking (${bookingCode}) from ${ctx.user.fullName}`,
      bodyText: `You have a new confirmed ${durationLabel} booking (${bookingCode}).\n\nDuration: ${durationLabel}\nMeeting Location: ${meetingLocationDetails}, ${meetingCity}\nTime: ${preferredDateTime || 'Flexible'}\nCustomer Contact: ${customerPhone} / ${customerEmail}\nPayment Option: ${pricing.label} — Total ₦${pricing.totalAmountNgn.toLocaleString()} (Company 10%: ₦${pricing.companyCommissionNgn.toLocaleString()} | Your Share: ₦${pricing.roseEarningsNgn.toLocaleString()}).`,
      actionUrl: '/member/dashboard',
    });
  }

  const signedReceiptToken = signPayload({
    kind: 'booking_receipt',
    bookingCode,
    snap: {
      ...bookingSnapshot,
      paymentStatus: initialPaymentStatus,
      bookingStatus: 'confirmed',
    },
    exp: Date.now() + 7 * 86_400_000,
  });

  return NextResponse.json({
    ok: true,
    requiresPaystack: false,
    bookingCode,
    redirectUrl: `/bookings/confirmation?code=${encodeURIComponent(
      bookingCode
    )}&token=${encodeURIComponent(signedReceiptToken)}`,
    pricing,
    bookingDays,
  });
}

export async function PATCH(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx.user || ctx.user.role !== 'member') {
    return NextResponse.json(
      { error: 'Only the booked Rose can mark a meetup as completed.' },
      { status: 403 }
    );
  }

  const body = (await req.json()) as { bookingId?: string };
  if (!body.bookingId) {
    return NextResponse.json({ error: 'bookingId is required.' }, { status: 400 });
  }

  const updated = markBookingMeetupCompleted(body.bookingId, ctx.user.id);
  if (!updated) {
    return NextResponse.json({ error: 'Booking not found.' }, { status: 404 });
  }

  return NextResponse.json({ ok: true, booking: updated });
}
