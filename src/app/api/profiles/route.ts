import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/auth';
import { isApprovedRoseMember, listApprovedPublicProfiles } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const ctx = await getAuthContext();

  if (!ctx.user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const isApprovedRose =
    ctx.user.role === 'member' ? isApprovedRoseMember(ctx.user.id) : false;

  const hasAccess =
    ctx.isAdmin ||
    isApprovedRose ||
    (ctx.user.role === 'customer' &&
      ctx.user.emailVerified &&
      ctx.user.ageVerified &&
      Boolean(ctx.activeMembership));

  if (!hasAccess) {
    return NextResponse.json(
      {
        error: 'Active daily membership required.',
        paywallRedirect:
          ctx.user.role === 'member' ? '/member/dashboard' : '/membership/paywall',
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
  const sortBy = (sp.get('sortBy') as
    | 'recent'
    | 'age_asc'
    | 'age_desc'
    | 'location'
    | null) || 'recent';

  const profiles = listApprovedPublicProfiles({
    viewerUserId:
      ctx.isAdmin || ctx.user.role === 'member' ? undefined : ctx.user.id,
    search,
    location,
    minAge,
    maxAge,
    interest,
    sortBy,
    includeAllAuthorisedForAdmin: ctx.isAdmin,
  });

  return NextResponse.json({
    profiles,
    isRosePeerView: isApprovedRose,
    activeMembership: ctx.activeMembership,
  });
}
