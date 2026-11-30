import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/auth';
import { getDb } from '@/lib/db';

export async function POST(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx.user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const body = (await req.json()) as {
    profileId?: string;
    action?: 'block' | 'unblock';
  };

  if (!body.profileId) {
    return NextResponse.json({ error: 'profileId is required.' }, { status: 400 });
  }

  const db = getDb();
  if (body.action === 'unblock') {
    db.prepare(
      `DELETE FROM user_blocks WHERE blocker_user_id = ? AND blocked_profile_id = ?`
    ).run(ctx.user.id, body.profileId);
    return NextResponse.json({ ok: true, blocked: false });
  }

  db.prepare(
    `INSERT OR IGNORE INTO user_blocks (id, blocker_user_id, blocked_profile_id, created_at)
     VALUES (?, ?, ?, ?)`
  ).run(crypto.randomUUID(), ctx.user.id, body.profileId, new Date().toISOString());

  return NextResponse.json({ ok: true, blocked: true });
}
