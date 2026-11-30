import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/auth';
import { getApprovedPublicProfileById } from '@/lib/db';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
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
        error: 'Active daily membership required.',
        paywallRedirect: '/membership/paywall',
      },
      { status: 402 }
    );
  }

  const { id } = await context.params;
  const profile = getApprovedPublicProfileById(id, ctx.user.id);
  if (!profile) {
    return NextResponse.json({ error: 'Profile not found or unavailable.' }, { status: 404 });
  }

  return NextResponse.json({ profile, activeMembership: ctx.activeMembership });
}
