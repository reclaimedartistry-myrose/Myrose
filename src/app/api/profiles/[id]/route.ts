import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/auth';
import { getApprovedPublicProfileById, isApprovedRoseMember } from '@/lib/db';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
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

  const { id } = await context.params;
  const profile = getApprovedPublicProfileById(
    id,
    ctx.isAdmin || ctx.user.role === 'member' ? undefined : ctx.user.id,
    { includeAllAuthorisedForAdmin: ctx.isAdmin }
  );
  if (!profile) {
    return NextResponse.json({ error: 'Profile not found or unavailable.' }, { status: 404 });
  }

  return NextResponse.json({
    profile,
    isRosePeerView: isApprovedRose,
    activeMembership: ctx.activeMembership,
  });
}
