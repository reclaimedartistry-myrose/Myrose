import { NextRequest, NextResponse } from 'next/server';
import { createSessionCookie, getAuthContext } from '@/lib/auth';
import { getDb, listPaymentsForUser } from '@/lib/db';
import {
  calculateAgeFromDob,
  hashPassword,
  sanitizeText,
  verifyPassword,
} from '@/lib/security';
import { flushToSupabase } from '@/lib/supabase/persistence';

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx.user) {
    return NextResponse.json({ error: 'Unauthenticated' }, { status: 401 });
  }

  const db = getDb();
  const memberships = db
    .prepare(`SELECT * FROM memberships WHERE user_id = ? ORDER BY created_at DESC`)
    .all(ctx.user.id);
  const payments = listPaymentsForUser(ctx.user.id);
  const blocks = db
    .prepare(
      `SELECT ub.id, ub.blocked_profile_id, ub.created_at, mp.nickname, mp.general_location
       FROM user_blocks ub
       JOIN member_profiles mp ON mp.id = ub.blocked_profile_id
       WHERE ub.blocker_user_id = ?
       ORDER BY ub.created_at DESC`
    )
    .all(ctx.user.id);
  const notifications = db
    .prepare(
      `SELECT id, event_type, subject, body_text, created_at, is_read
       FROM notifications
       WHERE user_id = ? OR recipient_email = ?
       ORDER BY created_at DESC LIMIT 20`
    )
    .all(ctx.user.id, ctx.user.email);

  return NextResponse.json({
    user: ctx.user,
    activeMembership: ctx.activeMembership,
    memberships,
    payments,
    blocks,
    notifications,
  });
}

export async function PATCH(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx.user) {
    return NextResponse.json({ error: 'Unauthenticated' }, { status: 401 });
  }

  const body = (await req.json()) as {
    fullName?: string;
    preferredLocation?: string;
    gender?: string;
    dateOfBirth?: string;
    confirmAgeVerification?: boolean;
    currentPassword?: string;
    newPassword?: string;
  };

  const db = getDb();
  const nowIso = new Date().toISOString();

  if (body.newPassword) {
    if (!body.currentPassword || body.newPassword.length < 8) {
      return NextResponse.json(
        { error: 'Current password and an 8+ character new password are required.' },
        { status: 400 }
      );
    }
    const row = db
      .prepare(`SELECT password_hash FROM users WHERE id = ?`)
      .get(ctx.user.id) as { password_hash: string };
    if (!verifyPassword(body.currentPassword, row.password_hash)) {
      return NextResponse.json(
        { error: 'Your current password is incorrect.' },
        { status: 400 }
      );
    }
    db.prepare(`UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?`).run(
      hashPassword(body.newPassword),
      nowIso,
      ctx.user.id
    );
  }

  if (body.dateOfBirth) {
    const age = calculateAgeFromDob(body.dateOfBirth);
    if (age < 18) {
      return NextResponse.json(
        { error: 'You must be at least 18 years old.' },
        { status: 400 }
      );
    }
    db.prepare(
      `UPDATE users SET date_of_birth = ?, age_verified = 1, age_verified_at = ?, updated_at = ? WHERE id = ?`
    ).run(body.dateOfBirth, nowIso, nowIso, ctx.user.id);
  } else if (body.confirmAgeVerification) {
    db.prepare(
      `UPDATE users SET age_verified = 1, age_verified_at = ?, updated_at = ? WHERE id = ?`
    ).run(nowIso, nowIso, ctx.user.id);
  }

  if (body.fullName || body.preferredLocation || body.gender) {
    db.prepare(
      `UPDATE users
       SET full_name = COALESCE(?, full_name),
           preferred_location = COALESCE(?, preferred_location),
           gender = COALESCE(?, gender),
           updated_at = ?
       WHERE id = ?`
    ).run(
      body.fullName ? sanitizeText(body.fullName, 120) : null,
      body.preferredLocation ? sanitizeText(body.preferredLocation, 120) : null,
      body.gender ? sanitizeText(body.gender, 40) : null,
      nowIso,
      ctx.user.id
    );
  }

  await flushToSupabase(['users']);
  await createSessionCookie(ctx.user.id);
  return NextResponse.json({ ok: true });
}
