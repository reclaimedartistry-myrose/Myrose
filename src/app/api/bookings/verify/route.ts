import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext, SETTLEMENT_COOKIE_NAME } from '@/lib/auth';
import { getBookingByCodeOrReference, getDb } from '@/lib/db';
import { getPaystackSecretKey, isLivePaystackConfigured } from '@/lib/paystack';
import { verifySignedPayload } from '@/lib/security';
import { sendPlatformNotification } from '@/lib/email';
import { flushToSupabase } from '@/lib/supabase/persistence';
import type { RoseBookingRecord } from '@/lib/types';

export async function GET(req: NextRequest) {
  const ctx = await getAuthContext();
  const sp = req.nextUrl.searchParams;
  const reference = sp.get('reference') || '';
  const code = sp.get('code') || '';
  const token = sp.get('token') || '';

  const db = getDb();
  const nowIso = new Date().toISOString();

  // Hydrate booking across serverless instances if signed token is present
  const decodedToken = token
    ? verifySignedPayload<{
        kind?: string;
        ref?: string;
        bookingCode?: string;
        snap?: Record<string, unknown>;
      }>(token)
    : null;

  const audience = ctx.isAdmin
    ? 'admin'
    : ctx.user?.role === 'member'
      ? 'member'
      : 'customer';

  let booking = getBookingByCodeOrReference(reference || code, audience);

  if (!booking && decodedToken?.snap) {
    const s = decodedToken.snap;
    const snapDays = Math.min(30, Math.max(1, Math.round(Number(s.bookingDays) || 1)));
    const snapTotal = Number(s.totalAmountNgn);
    const snapCompany = Math.round(snapTotal * 0.1);
    const snapRose = snapTotal - snapCompany;
    const snapVerificationCode = s.meetupVerificationCode
      ? String(s.meetupVerificationCode)
      : String(Math.floor(100000 + Math.random() * 900000));

    db.prepare(
      `INSERT OR IGNORE INTO rose_bookings (
         id, booking_code, customer_user_id, customer_name, customer_email, customer_phone,
         profile_id, member_user_id, rose_nickname, booking_type, booking_days, meeting_city, meeting_location_details,
         preferred_date_time, special_notes, payment_option, base_price_ngn, surcharge_percent,
         surcharge_ngn, total_amount_ngn, company_commission_ngn, rose_earnings_ngn,
         meetup_verification_code, customer_satisfied, meetup_verified_at,
         payment_reference, payment_status, booking_status, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, ?, ?, ?, ?, ?)`
    ).run(
      String(s.id),
      String(s.bookingCode),
      String(s.customerUserId),
      String(s.customerName),
      String(s.customerEmail),
      String(s.customerPhone),
      String(s.profileId),
      String(s.memberUserId),
      String(s.roseNickname),
      s.bookingType === 'overnight' ? 'overnight' : 'short_time',
      snapDays,
      String(s.meetingCity),
      String(s.meetingLocationDetails),
      s.preferredDateTime ? String(s.preferredDateTime) : null,
      s.specialNotes ? String(s.specialNotes) : null,
      String(s.paymentOption),
      Number(s.basePriceNgn),
      Number(s.surchargePercent),
      Number(s.surchargeNgn),
      snapTotal,
      snapCompany,
      snapRose,
      snapVerificationCode,
      reference || null,
      String(s.paymentStatus || (reference ? 'pending_paystack' : 'due_on_arrival')),
      String(s.bookingStatus || (reference ? 'awaiting_payment' : 'confirmed')),
      String(s.createdAt || nowIso),
      nowIso
    );
    booking = getBookingByCodeOrReference(
      reference || code || String(s.bookingCode),
      audience
    );
  }

  if (!booking) {
    return NextResponse.json({ error: 'Booking record not found.' }, { status: 404 });
  }

  // Access check: customer who booked, member booked, or admin
  if (
    ctx.user &&
    !ctx.isAdmin &&
    ctx.user.id !== booking.customerUserId &&
    ctx.user.id !== booking.memberUserId
  ) {
    return NextResponse.json({ error: 'Unauthorized booking view.' }, { status: 403 });
  }

  // If this is an online Paystack booking that hasn't been marked paid_online yet, verify settlement!
  if (booking.paymentOption === 'pay_now' && booking.paymentStatus !== 'paid_online' && reference) {
    let settled = false;

    if (isLivePaystackConfigured()) {
      const secretKey = getPaystackSecretKey();
      const res = await fetch(
        `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
        {
          headers: { Authorization: `Bearer ${secretKey}` },
          cache: 'no-store',
        }
      );
      const payload = (await res.json()) as {
        status?: boolean;
        data?: { status?: string; amount?: number; currency?: string };
      };
      if (
        res.ok &&
        payload.status &&
        payload.data?.status === 'success' &&
        payload.data?.currency === 'NGN' &&
        (payload.data?.amount ?? 0) >= booking.totalAmountNgn * 100
      ) {
        settled = true;
      }
    } else {
      // Check local DB payment row OR HMAC settlement cookie
      const payRow = db
        .prepare(`SELECT gateway_settled, status FROM payments WHERE reference = ? LIMIT 1`)
        .get(reference) as { gateway_settled?: number; status?: string } | undefined;

      if (payRow && (Number(payRow.gateway_settled) === 1 || payRow.status === 'success')) {
        settled = true;
      } else {
        const cookieStore = await cookies();
        const rawSettle = cookieStore.get(SETTLEMENT_COOKIE_NAME)?.value;
        const verifiedCookie = rawSettle
          ? verifySignedPayload<{ settledRef?: string; uid?: string }>(rawSettle)
          : null;
        if (verifiedCookie?.settledRef === reference) {
          settled = true;
        }
      }
    }

    if (settled) {
      db.prepare(
        `INSERT OR IGNORE INTO payments (
           id, user_id, reference, amount_ngn, amount_kobo, currency,
           provider, status, gateway_settled, verified_at, created_at
         ) VALUES (?, ?, ?, ?, ?, 'NGN', 'paystack', 'success', 1, ?, ?)`
      ).run(
        `pay-${booking.id}`,
        booking.customerUserId,
        reference,
        booking.totalAmountNgn,
        booking.totalAmountNgn * 100,
        nowIso,
        nowIso
      );

      db.prepare(
        `UPDATE payments SET status = 'success', gateway_settled = 1, verified_at = ? WHERE reference = ?`
      ).run(nowIso, reference);

      db.prepare(
        `UPDATE rose_bookings
         SET payment_status = 'paid_online',
             booking_status = 'confirmed',
             updated_at = ?
         WHERE id = ?`
      ).run(nowIso, booking.id);

      const memberRow = db
        .prepare(`SELECT email FROM users WHERE id = ? LIMIT 1`)
        .get(booking.memberUserId) as { email: string } | undefined;

      if (memberRow) {
        await sendPlatformNotification({
          userId: booking.memberUserId,
          recipientEmail: memberRow.email,
          eventType: 'rose_booked_paid',
          subject: `Paid Booking Confirmed (${booking.bookingCode})`,
          bodyText: `Online payment of ₦${booking.totalAmountNgn.toLocaleString()} has been verified via Paystack for booking ${booking.bookingCode}.\nMeeting Location: ${booking.meetingLocationDetails}, ${booking.meetingCity}\nCustomer Contact: ${booking.customerPhone} / ${booking.customerEmail}\n\nAfter meeting the customer and ensuring they are satisfied, ask the customer for their 6-digit Satisfaction Code and enter it on your Rose Dashboard to record a Successful Meet Up.`,
          actionUrl: '/member/dashboard',
        });
      }

      if (booking.meetupVerificationCode) {
        await sendPlatformNotification({
          userId: booking.customerUserId,
          recipientEmail: booking.customerEmail,
          eventType: 'customer_booking_confirmed',
          subject: `Paid Booking Confirmed (${booking.bookingCode}) — Your 6-Digit Satisfaction Code`,
          bodyText: `Your payment of ₦${booking.totalAmountNgn.toLocaleString()} for ${booking.roseNickname} (${booking.bookingCode}) is verified.\n\nYour Private 6-Digit Meet-Up Satisfaction Code: ${booking.meetupVerificationCode}\n\nKeep this code private until you meet with ${booking.roseNickname} and are satisfied. Only share this code with her once you are happy so she can enter it on MY ROSE to confirm a Successful Meet Up.`,
          actionUrl: '/account/bookings',
        });
      }

      await flushToSupabase([
        'payments',
        'rose_bookings',
        'member_profiles',
        'notifications',
      ]);

      booking = getBookingByCodeOrReference(booking.bookingCode, audience) as RoseBookingRecord;
    }
  }

  return NextResponse.json({ ok: true, booking });
}
