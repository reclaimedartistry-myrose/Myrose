import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/auth';
import { getDb } from '@/lib/db';
import {
  deleteFromSupabase,
  flushToSupabase,
} from '@/lib/supabase/persistence';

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
    const existing = db
      .prepare(
        `SELECT id FROM user_blocks WHERE blocker_user_id = ? AND blocked_profile_id = ? LIMIT 1`
      )
      .get(ctx.user.id, body.profileId) as { id: string } | undefined;
    db.prepare(
      `DELETE FROM user_blocks WHERE blocker_user_id = ? AND blocked_profile_id = ?`
    ).run(ctx.user.id, body.profileId);
    if (existing) {
      await deleteFromSupabase('user_blocks', 'id', existing.id);
    }
    return NextResponse.json({ ok: true, blocked: false });
  }

  db.prepare(
    `INSERT OR IGNORE INTO user_blocks (id, blocker_user_id, blocked_profile_id, created_at)
     VALUES (?, ?, ?, ?)`
  ).run(crypto.randomUUID(), ctx.user.id, body.profileId, new Date().toISOString());

  await flushToSupabase(['user_blocks']);

  return NextResponse.json({ ok: true, blocked: true });
}
