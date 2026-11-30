import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getActiveMembershipForUser, getDb } from '@/lib/db';
import { createSessionCookie, issueMembershipPassCookie } from '@/lib/auth';
import { checkRateLimit, verifyPassword } from '@/lib/security';

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Please enter your password.'),
  expectedRole: z.enum(['customer', 'member', 'admin']).optional(),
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
    const userRow = db
      .prepare(`SELECT * FROM users WHERE email = ? LIMIT 1`)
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

    const role = String(userRow.role);
    if (parsed.data.expectedRole === 'admin' && role !== 'admin') {
      return NextResponse.json(
        { error: 'Unauthorised: Administrator privileges are required.' },
        { status: 403 }
      );
    }

    if (role === 'admin') {
      const adminCheck = db
        .prepare(`SELECT 1 FROM admin_users WHERE user_id = ? AND is_active = 1`)
        .get(String(userRow.id));
      if (!adminCheck) {
        return NextResponse.json(
          { error: 'Administrator authorisation is inactive.' },
          { status: 403 }
        );
      }
    }

    await createSessionCookie(String(userRow.id));
    if (role === 'customer') {
      const existingPass = getActiveMembershipForUser(String(userRow.id));
      if (existingPass) {
        await issueMembershipPassCookie(existingPass);
      }
    }

    let redirectTo = '/';
    if (role === 'admin') {
      redirectTo = parsed.data.expectedRole === 'admin' ? '/admin' : '/';
    } else if (role === 'member') {
      redirectTo = '/member/dashboard';
    } else {
      const emailVerified = Number(userRow.email_verified) === 1;
      redirectTo = emailVerified ? '/' : '/verify-email';
    }

    return NextResponse.json({
      ok: true,
      role,
      emailVerified: Number(userRow.email_verified) === 1,
      redirectTo,
    });
  } catch {
    return NextResponse.json({ error: 'Unable to sign in right now.' }, { status: 500 });
  }
}
