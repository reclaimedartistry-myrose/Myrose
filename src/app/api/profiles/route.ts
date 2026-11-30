import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/auth';
import { listApprovedPublicProfiles } from '@/lib/db';

export async function GET(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx.user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const hasAccess =
    ctx.isAdmin ||
    (ctx.user.role === 'customer' &&
      ctx.user.emailVerified &&
      ctx.user.ageVerified &&
      Boolean(ctx.activeMembership));

  if (!hasAccess) {
    return NextResponse.json(
      {
        error: 'An active 24-hour My Rose membership is required to browse member profiles.',
        paywallRedirect: '/membership/paywall',
      },
      { status: 402 }
    );
  }

  const sp = req.nextUrl.searchParams;
  const search = sp.get('search') || undefined;
  const location = sp.get('location') || undefined;
  const minAge = sp.get('minAge') ? Number(sp.get('minAge')) : undefined;
  const maxAge = sp.get('maxAge') ? Number(sp.get('maxAge')) : undefined;
  const interest = sp.get('interest') || undefined;
  const sortBy = (sp.get('sortBy') as 'recent' | 'age_asc' | 'age_desc' | 'location') || 'recent';

  const profiles = listApprovedPublicProfiles({
    viewerUserId: ctx.user.id,
    search,
    location,
    minAge,
    maxAge,
    interest,
    sortBy,
    preferredLocation: ctx.user.preferredLocation,
  });

  return NextResponse.json({
    profiles,
    activeMembership: ctx.activeMembership,
  });
}
