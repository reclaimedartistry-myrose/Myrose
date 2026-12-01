import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/auth';
import { updateMemberPricing } from '@/lib/db';
import {
  computeBookingPricing,
  OVERNIGHT_MAX_NGN,
  OVERNIGHT_MIN_NGN,
  SHORT_TIME_MAX_NGN,
  SHORT_TIME_MIN_NGN,
} from '@/lib/booking-pricing';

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

  const saved = updateMemberPricing(ctx.user.id, {
    shortTimePriceNgn: parsedShort,
    overnightPriceNgn: parsedOvernight,
  });

  const shortBreakdown = computeBookingPricing(saved.shortTimePriceNgn, 'pay_now');
  const overnightBreakdown = computeBookingPricing(saved.overnightPriceNgn, 'pay_now');

  return NextResponse.json({
    ok: true,
    priceTagNgn: saved.shortTimePriceNgn,
    shortTimePriceNgn: saved.shortTimePriceNgn,
    overnightPriceNgn: saved.overnightPriceNgn,
    companyCommissionPercent: 10,
    shortTimeRoseEarningsNgn: shortBreakdown.roseEarningsNgn,
    overnightRoseEarningsNgn: overnightBreakdown.roseEarningsNgn,
    notice: `Saved! Short Time: ₦${saved.shortTimePriceNgn.toLocaleString()} (your 90%: ₦${shortBreakdown.roseEarningsNgn.toLocaleString()}) • Overnight: ₦${saved.overnightPriceNgn.toLocaleString()} (your 90%: ₦${overnightBreakdown.roseEarningsNgn.toLocaleString()}).`,
  });
}
