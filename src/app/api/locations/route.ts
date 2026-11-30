import { NextRequest, NextResponse } from 'next/server';
import { getAllLocations, getPlatformSettings } from '@/lib/db';
import { resolveNearestNigerianLocation } from '@/lib/locations-data';

export async function GET(req: NextRequest) {
  const latStr = req.nextUrl.searchParams.get('lat');
  const lngStr = req.nextUrl.searchParams.get('lng');

  let resolved = null;
  if (latStr && lngStr) {
    const lat = Number(latStr);
    const lng = Number(lngStr);
    if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
      resolved = resolveNearestNigerianLocation(lat, lng);
    }
  }

  const locations = getAllLocations();
  const settings = getPlatformSettings();

  return NextResponse.json({
    locations,
    resolved,
    paywallSummary: {
      dailyMembershipPriceNgn: settings.dailyMembershipPriceNgn,
      membershipDurationHours: settings.membershipDurationHours,
      paymentDescription: settings.paymentDescription,
      promotionalText: settings.promotionalText,
      membershipAvailable: settings.membershipAvailable,
    },
  });
}
