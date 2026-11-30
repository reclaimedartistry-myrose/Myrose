import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/auth';
import { updateMemberPriceTag } from '@/lib/db';
import { computeBookingPricing } from '@/lib/booking-pricing';

export async function POST(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx.user || ctx.user.role !== 'member') {
    return NextResponse.json(
      { error: 'Only registered Rose member accounts can set a profile price tag.' },
      { status: 401 }
    );
  }

  const body = (await req.json()) as { priceTagNgn?: number | string };
  const parsed = Number(String(body.priceTagNgn ?? '').replace(/[^0-9.]/g, ''));

  if (!Number.isFinite(parsed) || parsed < 1000) {
    return NextResponse.json(
      { error: 'Please enter a valid price tag of at least ₦1,000.' },
      { status: 400 }
    );
  }

  const savedPriceNgn = updateMemberPriceTag(ctx.user.id, parsed);
  const breakdown = computeBookingPricing(savedPriceNgn, 'pay_now');

  return NextResponse.json({
    ok: true,
    priceTagNgn: savedPriceNgn,
    companyCommissionPercent: 10,
    companyCommissionNgn: breakdown.companyCommissionNgn,
    roseEarningsNgn: breakdown.roseEarningsNgn,
    notice: `Your price tag is set to ₦${savedPriceNgn.toLocaleString()}. Please note: 10% (₦${breakdown.companyCommissionNgn.toLocaleString()}) belongs to MY ROSE (the company), and 90% (₦${breakdown.roseEarningsNgn.toLocaleString()}) belongs to you.`,
  });
}
