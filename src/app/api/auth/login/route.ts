import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { MEMBER_INVITE_COOKIE_NAME } from '@/lib/auth';
import {
  ensureAuthorisedMemberAccount,
  getActiveMembershipForUser,
  getDb,
  isEmailAuthorisedForMember,
  isEmailRevokedForMember,
} from '@/lib/db';
import { attachSessionAndPassCookies, resolvePostAuthDestination } from '@/lib/google-auth-utils';
import { checkRateLimit, verifyPassword, verifySignedPayload } from '@/lib/security';
import {
  ensureSupabaseHydrated,
  flushToSupabase,
} from '@/lib/supabase/persistence';

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Please enter your password.'),
  expectedRole: z.enum(['customer', 'member', 'admin']).optional(),
  inviteToken: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for') || 'local';
  const rl = checkRateLimit(`login:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many sign-in attempts. Please wait ${rl.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  try {
    await ensureSupabaseHydrated();
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid credentials.' },
        { status: 400 }
      );
    }

    const normalizedEmail = parsed.data.email.toLowerCase().trim();
    const db = getDb();

    if (isEmailRevokedForMember(normalizedEmail, db)) {
      return NextResponse.json(
        { error: 'Your Rose Member authorisation has been revoked by the Administrator.' },
        { status: 403 }
      );
    }

    const userRow = db
      .prepare(`SELECT * FROM users WHERE lower(trim(email)) = ? LIMIT 1`)
      .get(normalizedEmail) as Record<string, unknown> | undefined;

    if (!userRow || !verifyPassword(parsed.data.password, String(userRow.password_hash))) {
      return NextResponse.json(
        { error: 'Invalid email address or password.' },
        { status: 401 }
      );
    }

    if (Number(userRow.is_active) !== 1) {
      return NextResponse.json(
        { error: 'This account has been suspended. Please contact support.' },
        { status: 403 }
      );
    }

    const rawInvite =
      parsed.data.inviteToken?.trim() ||
      req.cookies.get(MEMBER_INVITE_COOKIE_NAME)?.value ||
      null;
    const verifiedInvite = rawInvite
      ? verifySignedPayload<{ email?: string; purpose?: string }>(rawInvite)
      : null;
    const hasValidInvite = Boolean(
      verifiedInvite &&
        verifiedInvite.purpose === 'member_invite' &&
        verifiedInvite.email?.toLowerCase().trim() === normalizedEmail
    );

    let role = String(userRow.role);
    let userId = String(userRow.id);
    let emailVerified = Number(userRow.email_verified) === 1;

    if (
      role !== 'admin' &&
      (hasValidInvite || role === 'member' || isEmailAuthorisedForMember(normalizedEmail, db))
    ) {
      const provisioned = ensureAuthorisedMemberAccount({
        email: normalizedEmail,
        fullName: String(userRow.full_name || ''),
        existingUserId: userId,
        forceAuthorise: hasValidInvite || role === 'member',
      });
      userId = provisioned.userId;
      role = 'member';
      emailVerified = true;
      await flushToSupabase([
        'users',
        'approved_emails',
        'member_profiles',
        'private_member_details',
        'profile_applications',
      ]);
    }

    if (parsed.data.expectedRole === 'admin' && role !== 'admin') {
      return NextResponse.json(
        { error: 'Unauthorised: Administrator privileges are required.' },
        { status: 403 }
      );
    }

    if (role === 'admin') {
      const adminCheck = db
        .prepare(`SELECT 1 FROM admin_users WHERE user_id = ? AND is_active = 1`)
        .get(userId);
      if (!adminCheck) {
        return NextResponse.json(
          { error: 'Administrator authorisation is inactive.' },
          { status: 403 }
        );
      }
    }

    const hasActivePass =
      role === 'customer' ? Boolean(getActiveMembershipForUser(userId)) : false;

    let redirectTo = '/';
    if (!emailVerified && role === 'customer') {
      redirectTo = '/verify-email';
    } else {
      redirectTo = resolvePostAuthDestination({
        role,
        hasActivePass,
        requestedNext: parsed.data.expectedRole === 'admin' ? '/admin' : null,
      });
    }

    const res = NextResponse.json({
      ok: true,
      role,
      emailVerified,
      redirectTo,
    });
    await attachSessionAndPassCookies(res, userId, role);
    return res;
  } catch {
    return NextResponse.json({ error: 'Unable to sign in right now.' }, { status: 500 });
  }
}
