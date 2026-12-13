import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import {
  CAPTURE_PENALTY_COOKIE_NAME,
  clearSessionCookie,
  getAuthContext,
  issueMembershipPassCookie,
  type SignedCapturePenalty,
} from '@/lib/auth';
import { getDb } from '@/lib/db';
import { signPayload, verifySignedPayload } from '@/lib/security';
import { flushToSupabase } from '@/lib/supabase/persistence';

const THIRTY_MINUTES_MS = 30 * 60 * 1000;
const MIN_STRIKE_ESCALATION_GAP_MS = 8_000;

const VERIFIED_CAPTURE_SIGNALS = new Set([
  'display_media_recording',
  'media_stream_capture',
  'os_printscreen_capture',
  'macos_screen_capture_tool',
  'windows_snipping_or_gamebar_recorder',
  'native_screen_capture_event',
]);

interface CaptureViolationBody {
  confirmedCapture?: boolean;
  signal?: string;
  acknowledgedStrikeOne?: boolean;
}

export async function POST(req: NextRequest) {
  let body: CaptureViolationBody = {};
  try {
    body = (await req.json()) as CaptureViolationBody;
  } catch {
    return NextResponse.json({ ok: true, ignored: true });
  }

  // Strictly require 100% verified screen-recording or capture-tool signal
  if (
    body.confirmedCapture !== true ||
    typeof body.signal !== 'string' ||
    !VERIFIED_CAPTURE_SIGNALS.has(body.signal)
  ) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  const ctx = await getAuthContext();
  if (!ctx.user || ctx.isAdmin || ctx.user.role !== 'customer') {
    return NextResponse.json({ ok: true, ignored: true });
  }

  const db = getDb();
  const cookieStore = await cookies();
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  // Clear legacy v1 cookie if present
  cookieStore.delete('myrose_capture_penalty');

  const rawPenalty = cookieStore.get(CAPTURE_PENALTY_COOKIE_NAME)?.value;
  const existingCookiePenalty = rawPenalty
    ? verifySignedPayload<SignedCapturePenalty>(rawPenalty)
    : null;

  const active = ctx.activeMembership;

  // Determine prior strikes for this user's active pass across DB + signed cookie
  let prevStrikes = 0;
  if (active) {
    const dbRow = db
      .prepare(`SELECT capture_strikes FROM memberships WHERE id = ? LIMIT 1`)
      .get(active.id) as { capture_strikes?: number } | undefined;
    prevStrikes = Number(dbRow?.capture_strikes || 0);
    if (
      existingCookiePenalty &&
      existingCookiePenalty.uid === ctx.user.id &&
      existingCookiePenalty.mid === active.id
    ) {
      prevStrikes = Math.max(prevStrikes, Number(existingCookiePenalty.strikes || 0));
    }
  } else if (existingCookiePenalty && existingCookiePenalty.uid === ctx.user.id) {
    prevStrikes = Math.max(1, Number(existingCookiePenalty.strikes || 0));
  }

  // Guard against keydown+keyup bounce or duplicate dispatch from a single capture invocation:
  // Never escalate Strike 1 -> Strike 2 unless Strike 1 warning was acknowledged AND >= 8s elapsed
  if (
    active &&
    prevStrikes === 1 &&
    (body.acknowledgedStrikeOne !== true ||
      (existingCookiePenalty?.lastStrikeAtMs &&
        nowMs - existingCookiePenalty.lastStrikeAtMs < MIN_STRIKE_ESCALATION_GAP_MS))
  ) {
    const remSec = Math.max(
      1,
      Math.floor((new Date(active.expiresAt).getTime() - nowMs) / 1000)
    );
    return NextResponse.json({
      ok: true,
      action: 'strike_1_deducted_30m',
      strikes: 1,
      deductedMinutes: 30,
      newExpiresAt: active.expiresAt,
      remainingSeconds: remSec,
    });
  }

  // STRIKE 2 (confirmed second capture attempt after Strike 1 warning):
  // Log out immediately and revoke access until they pay again
  if (!active || prevStrikes >= 1) {
    db.prepare(
      `UPDATE memberships
       SET status = 'revoked',
           expires_at = ?,
           capture_strikes = 2
       WHERE user_id = ? AND status = 'active'`
    ).run(nowIso, ctx.user.id);

    const revokedPayload: SignedCapturePenalty = {
      uid: ctx.user.id,
      mid: active?.id || existingCookiePenalty?.mid || 'revoked',
      strikes: 2,
      lastStrikeAtMs: nowMs,
      signal: body.signal,
      revoked: true,
      revokedAtMs: nowMs,
      exp: nowMs + 30 * 86_400_000,
    };

    await clearSessionCookie();

    cookieStore.set(
      CAPTURE_PENALTY_COOKIE_NAME,
      signPayload(revokedPayload as unknown as Record<string, unknown>),
      {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 30 * 86400,
      }
    );

    return NextResponse.json({
      ok: true,
      action: 'revoked_and_logged_out',
      strikes: 2,
      redirectTo: '/login?violation=revoked',
    });
  }

  // STRIKE 1: Lock user out, deduct 30 minutes from their 24h access, and issue fair warning
  const currentExpMs = new Date(active.expiresAt).getTime();
  const newExpMs = currentExpMs - THIRTY_MINUTES_MS;
  const newExpIso = new Date(newExpMs).toISOString();

  // If less than 30 minutes remained, deducting 30 minutes exhausts the pass
  if (newExpMs <= nowMs) {
    db.prepare(
      `UPDATE memberships
       SET status = 'revoked',
           expires_at = ?,
           capture_strikes = 2
       WHERE id = ?`
    ).run(nowIso, active.id);

    const exhaustedPayload: SignedCapturePenalty = {
      uid: ctx.user.id,
      mid: active.id,
      strikes: 2,
      lastStrikeAtMs: nowMs,
      signal: body.signal,
      revoked: true,
      revokedAtMs: nowMs,
      exp: nowMs + 30 * 86_400_000,
    };

    await clearSessionCookie();

    cookieStore.set(
      CAPTURE_PENALTY_COOKIE_NAME,
      signPayload(exhaustedPayload as unknown as Record<string, unknown>),
      {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 30 * 86400,
      }
    );

    return NextResponse.json({
      ok: true,
      action: 'revoked_and_logged_out',
      strikes: 2,
      redirectTo: '/login?violation=revoked',
    });
  }

  db.prepare(
    `UPDATE memberships
     SET expires_at = ?,
         capture_strikes = 1
     WHERE id = ?`
  ).run(newExpIso, active.id);

  const remainingSeconds = Math.max(1, Math.floor((newExpMs - nowMs) / 1000));
  const updatedMembership = {
    ...active,
    expiresAt: newExpIso,
    remainingSeconds,
  };

  await issueMembershipPassCookie(updatedMembership);

  const strikeOnePayload: SignedCapturePenalty = {
    uid: ctx.user.id,
    mid: active.id,
    strikes: 1,
    adjustedExpiresAt: newExpIso,
    lastStrikeAtMs: nowMs,
    signal: body.signal,
    revoked: false,
    exp: nowMs + 7 * 86_400_000,
  };

  cookieStore.set(
    CAPTURE_PENALTY_COOKIE_NAME,
    signPayload(strikeOnePayload as unknown as Record<string, unknown>),
    {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 7 * 86400,
    }
  );

  await flushToSupabase(['memberships']);

  return NextResponse.json({
    ok: true,
    action: 'strike_1_deducted_30m',
    strikes: 1,
    deductedMinutes: 30,
    newExpiresAt: newExpIso,
    remainingSeconds,
  });
}
