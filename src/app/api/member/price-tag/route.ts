import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/auth';
import {
  getDb,
  getPlatformSettings,
  updateMemberPricing,
  upsertPendingProfileChangeRequest,
} from '@/lib/db';
import {
  clampOvernightPrice,
  clampShortTimePrice,
  computeBookingPricing,
  OVERNIGHT_MAX_NGN,
  OVERNIGHT_MIN_NGN,
  SHORT_TIME_MAX_NGN,
  SHORT_TIME_MIN_NGN,
} from '@/lib/booking-pricing';
import { sendPlatformNotification } from '@/lib/email';
import { flushToSupabase } from '@/lib/supabase/persistence';

export async function POST(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx.user || ctx.user.role !== 'member') {
    return NextResponse.json(
      { error: 'Only registered Rose member accounts can set profile rates.' },
      { status: 401 }
    );
  }

  const body = (await req.json()) as {
    shortTimePriceNgn?: number | string;
    overnightPriceNgn?: number | string;
    priceTagNgn?: number | string;
  };

  const parsedShort = Math.round(
    Number(String(body.shortTimePriceNgn ?? body.priceTagNgn ?? '').replace(/[^0-9.]/g, ''))
  );
  const parsedOvernight = Math.round(
    Number(String(body.overnightPriceNgn ?? '').replace(/[^0-9.]/g, ''))
  );

  if (
    !Number.isFinite(parsedShort) ||
    parsedShort < SHORT_TIME_MIN_NGN ||
    parsedShort > SHORT_TIME_MAX_NGN
  ) {
    return NextResponse.json(
      {
        error: `Short Time price must be between ₦${SHORT_TIME_MIN_NGN.toLocaleString()} and ₦${SHORT_TIME_MAX_NGN.toLocaleString()}.`,
      },
      { status: 400 }
    );
  }

  if (
    !Number.isFinite(parsedOvernight) ||
    parsedOvernight < OVERNIGHT_MIN_NGN ||
    parsedOvernight > OVERNIGHT_MAX_NGN
  ) {
    return NextResponse.json(
      {
        error: `Overnight price must be between ₦${OVERNIGHT_MIN_NGN.toLocaleString()} and ₦${OVERNIGHT_MAX_NGN.toLocaleString()}.`,
      },
      { status: 400 }
    );
  }

  const db = getDb();
  const profileRow = db
    .prepare(
      `SELECT id, nickname, status, short_time_price_ngn, price_tag_ngn, overnight_price_ngn
       FROM member_profiles WHERE user_id = ? LIMIT 1`
    )
    .get(ctx.user.id) as
    | {
        id: string;
        nickname: string;
        status: string;
        short_time_price_ngn: number | null;
        price_tag_ngn: number | null;
        overnight_price_ngn: number | null;
      }
    | undefined;

  if (profileRow && profileRow.status === 'approved') {
    const currentShort = clampShortTimePrice(
      profileRow.short_time_price_ngn ?? profileRow.price_tag_ngn
    );
    const currentOvernight = clampOvernightPrice(profileRow.overnight_price_ngn);

    const changeReq = upsertPendingProfileChangeRequest({
      userId: ctx.user.id,
      profileId: profileRow.id,
      partialChanges: {
        shortTimePriceNgn: parsedShort,
        overnightPriceNgn: parsedOvernight,
      },
    });

    const settings = getPlatformSettings();
    await sendPlatformNotification({
      recipientEmail: settings.adminEmail,
      eventType: 'application_submitted',
      subject: `Rate Change Request Awaiting Approval: ${profileRow.nickname}`,
      bodyText: `Approved Rose ${profileRow.nickname} (${ctx.user.email}) requested new rates: Short Time ₦${parsedShort.toLocaleString()}, Overnight ₦${parsedOvernight.toLocaleString()}.`,
      actionUrl: `${req.nextUrl.origin}/admin/profiles`,
    });

    const shortBreakdown = computeBookingPricing(parsedShort, 'pay_now');
    const overnightBreakdown = computeBookingPricing(parsedOvernight, 'pay_now');

    await flushToSupabase(['profile_change_requests', 'notifications']);

    return NextResponse.json({
      ok: true,
      pendingAdminApproval: true,
      pendingChangeRequest: changeReq,
      priceTagNgn: currentShort,
      shortTimePriceNgn: currentShort,
      overnightPriceNgn: currentOvernight,
      requestedShortTimePriceNgn: parsedShort,
      requestedOvernightPriceNgn: parsedOvernight,
      companyCommissionPercent: 10,
      shortTimeRoseEarningsNgn: shortBreakdown.roseEarningsNgn,
      overnightRoseEarningsNgn: overnightBreakdown.roseEarningsNgn,
      notice: `Submitted for Administrator approval! Requested Short Time: ₦${parsedShort.toLocaleString()} • Overnight: ₦${parsedOvernight.toLocaleString()}. Your current approved rates stay live until approved.`,
    });
  }

  const saved = updateMemberPricing(ctx.user.id, {
    shortTimePriceNgn: parsedShort,
    overnightPriceNgn: parsedOvernight,
  });

  await flushToSupabase(['member_profiles']);

  const shortBreakdown = computeBookingPricing(saved.shortTimePriceNgn, 'pay_now');
  const overnightBreakdown = computeBookingPricing(saved.overnightPriceNgn, 'pay_now');

  return NextResponse.json({
    ok: true,
    pendingAdminApproval: false,
    priceTagNgn: saved.shortTimePriceNgn,
    shortTimePriceNgn: saved.shortTimePriceNgn,
    overnightPriceNgn: saved.overnightPriceNgn,
    companyCommissionPercent: 10,
    shortTimeRoseEarningsNgn: shortBreakdown.roseEarningsNgn,
    overnightRoseEarningsNgn: overnightBreakdown.roseEarningsNgn,
    notice: `Saved! Short Time: ₦${saved.shortTimePriceNgn.toLocaleString()} (your 90%: ₦${shortBreakdown.roseEarningsNgn.toLocaleString()}) • Overnight: ₦${saved.overnightPriceNgn.toLocaleString()} (your 90%: ₦${overnightBreakdown.roseEarningsNgn.toLocaleString()}).`,
  });
}
