import 'server-only';
import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import {
  ensureAuthorisedMemberAccount,
  getActiveMembershipForUser,
  getDb,
  isConfiguredAdminEmail,
  isEmailAuthorisedForMember,
  isEmailRevokedForMember,
  mapUserRow,
} from '@/lib/db';
import { hashPassword, signPayload, verifySignedPayload } from '@/lib/security';
import {
  ensureSupabaseHydrated,
  flushToSupabase,
} from '@/lib/supabase/persistence';
import type { ActiveMembershipInfo, SessionUser, UserRole } from '@/lib/types';

export const SESSION_COOKIE_NAME = 'myrose_session';
export const PASS_COOKIE_NAME = 'myrose_pass';
export const SETTLEMENT_COOKIE_NAME = 'myrose_settlement';
export const OTP_COOKIE_NAME = 'myrose_otp_challenge';
export const MEMBER_INVITE_COOKIE_NAME = 'myrose_member_invite';
export const CAPTURE_PENALTY_COOKIE_NAME = 'myrose_capture_penalty_v2';

export interface SignedCapturePenalty {
  uid: string;
  mid: string;
  strikes: number;
  adjustedExpiresAt?: string;
  lastStrikeAtMs?: number;
  signal?: string;
  revoked?: boolean;
  revokedAtMs?: number;
  exp: number;
}

export async function clearCapturePenaltyCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(CAPTURE_PENALTY_COOKIE_NAME);
  cookieStore.delete('myrose_capture_penalty');
}

const SESSION_TTL_MS = 14 * 24 * 3_600_000; // 14 days

function hashSessionToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

interface SignedSessionSnapshot {
  sid: string;
  uid: string;
  email: string;
  fullName: string;
  role: UserRole;
  gender: string | null;
  dob: string | null;
  loc: string;
  ev: boolean;
  av: boolean;
  exp: number;
}

export async function createSessionCookie(userId: string): Promise<string> {
  const db = getDb();
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(rawToken);
  const now = Date.now();
  const expiresAt = new Date(now + SESSION_TTL_MS).toISOString();

  db.prepare(
    `INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?)`
  ).run(crypto.randomUUID(), userId, tokenHash, expiresAt, new Date(now).toISOString());

  const userRow = db
    .prepare(`SELECT * FROM users WHERE id = ? LIMIT 1`)
    .get(userId) as Record<string, unknown> | undefined;

  const u = mapUserRow(userRow);
  const snapshot: SignedSessionSnapshot = {
    sid: rawToken,
    uid: userId,
    email: u?.email || '',
    fullName: u?.fullName || 'Member',
    role: u?.role || 'customer',
    gender: u?.gender || null,
    dob: u?.dateOfBirth || null,
    loc: u?.preferredLocation || 'Uyo, Akwa Ibom',
    ev: Boolean(u?.emailVerified),
    av: Boolean(u?.ageVerified),
    exp: now + SESSION_TTL_MS,
  };

  const signed = signPayload(snapshot as unknown as Record<string, unknown>);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, signed, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });

  return signed;
}

export async function issueMembershipPassCookie(membership: ActiveMembershipInfo): Promise<void> {
  const expiresMs = new Date(membership.expiresAt).getTime();
  const maxAgeSec = Math.max(1, Math.floor((expiresMs - Date.now()) / 1000));
  const signedPass = signPayload({
    mid: membership.id,
    uid: membership.userId,
    pid: membership.paymentId,
    startsAt: membership.startsAt,
    expiresAt: membership.expiresAt,
    durationHours: membership.durationHours,
    exp: expiresMs,
  });

  const cookieStore = await cookies();
  cookieStore.set(PASS_COOKIE_NAME, signedPass, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: maxAgeSec,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  const existing = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (existing) {
    const parsed = verifySignedPayload<{ sid?: string }>(existing);
    if (parsed?.sid) {
      const db = getDb();
      db.prepare(`DELETE FROM sessions WHERE token_hash = ?`).run(
        hashSessionToken(parsed.sid)
      );
    }
  }
  cookieStore.delete(SESSION_COOKIE_NAME);
  cookieStore.delete(PASS_COOKIE_NAME);
  cookieStore.delete(SETTLEMENT_COOKIE_NAME);
  cookieStore.delete(OTP_COOKIE_NAME);
}

export interface AuthContext {
  user: SessionUser | null;
  isAdmin: boolean;
  activeMembership: ActiveMembershipInfo | null;
}

export async function getAuthContext(): Promise<AuthContext> {
  await ensureSupabaseHydrated();

  const cookieStore = await cookies();
  const signed = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!signed) {
    return { user: null, isAdmin: false, activeMembership: null };
  }

  const parsed = verifySignedPayload<SignedSessionSnapshot>(signed);
  if (!parsed?.sid || !parsed?.uid || !parsed?.email) {
    return { user: null, isAdmin: false, activeMembership: null };
  }

  const db = getDb();
  const nowIso = new Date().toISOString();
  const normalizedCookieEmail = parsed.email.toLowerCase().trim();
  let mutatedInAuth = false;

  const rawInviteCookie = cookieStore.get(MEMBER_INVITE_COOKIE_NAME)?.value;
  const verifiedInvite = rawInviteCookie
    ? verifySignedPayload<{ email?: string; purpose?: string }>(rawInviteCookie)
    : null;
  const hasValidMemberInvite = Boolean(
    verifiedInvite &&
      verifiedInvite.purpose === 'member_invite' &&
      verifiedInvite.email?.toLowerCase().trim() === normalizedCookieEmail
  );

  // Check local instance DB; if running across multi-instance serverless, hydrate verified HMAC user
  let userRow = db
    .prepare(
      `SELECT * FROM users WHERE id = ? OR lower(trim(email)) = ? LIMIT 1`
    )
    .get(parsed.uid, normalizedCookieEmail) as Record<string, unknown> | undefined;

  const isAdminSession =
    parsed.role === 'admin' || isConfiguredAdminEmail(normalizedCookieEmail);

  const isRevokedMember =
    !isAdminSession && isEmailRevokedForMember(normalizedCookieEmail, db);

  if (
    isRevokedMember &&
    (parsed.role === 'member' ||
      hasValidMemberInvite ||
      (userRow && String(userRow.role) === 'member'))
  ) {
    return { user: null, isAdmin: false, activeMembership: null };
  }

  const shouldHydrateOrPromoteMember =
    !isAdminSession &&
    !isRevokedMember &&
    (parsed.role === 'member' ||
      hasValidMemberInvite ||
      isEmailAuthorisedForMember(normalizedCookieEmail, db));

  if (isAdminSession) {
    if (!userRow) {
      mutatedInAuth = true;
      const fallbackPass = hashPassword(crypto.randomBytes(24).toString('hex'));
      db.prepare(
        `INSERT OR IGNORE INTO users (
           id, email, password_hash, full_name, role, gender, date_of_birth,
           preferred_location, email_verified, age_verified, age_verified_at,
           is_active, created_at, updated_at
         ) VALUES (?, ?, ?, ?, 'admin', ?, ?, ?, 1, 1, ?, 1, ?, ?)`
      ).run(
        parsed.uid,
        normalizedCookieEmail,
        fallbackPass,
        parsed.fullName || 'Administrator',
        parsed.gender,
        parsed.dob || '1992-04-12',
        parsed.loc || 'Uyo, Akwa Ibom',
        nowIso,
        nowIso,
        nowIso
      );
      userRow = db
        .prepare(`SELECT * FROM users WHERE lower(trim(email)) = ? LIMIT 1`)
        .get(normalizedCookieEmail) as Record<string, unknown> | undefined;
    } else if (String(userRow.role) !== 'admin' || Number(userRow.is_active) !== 1) {
      mutatedInAuth = true;
      db.prepare(`UPDATE users SET role = 'admin', is_active = 1 WHERE id = ?`).run(
        String(userRow.id)
      );
      userRow = db
        .prepare(`SELECT * FROM users WHERE id = ? LIMIT 1`)
        .get(String(userRow.id)) as Record<string, unknown> | undefined;
    }

    if (userRow) {
      db.prepare(
        `INSERT OR IGNORE INTO admin_users (id, user_id, role_level, is_active, created_at)
         VALUES (?, ?, 'super_admin', 1, ?)`
      ).run(`adm-${String(userRow.id)}`, String(userRow.id), nowIso);
    }
  } else if (shouldHydrateOrPromoteMember) {
    const hadMemberBefore = Boolean(userRow && String(userRow.role) === 'member');
    const provisioned = ensureAuthorisedMemberAccount({
      email: normalizedCookieEmail,
      fullName: userRow ? String(userRow.full_name || parsed.fullName) : parsed.fullName,
      existingUserId: userRow ? String(userRow.id) : parsed.uid,
      forceAuthorise: parsed.role === 'member' || hasValidMemberInvite,
    });
    if (!hadMemberBefore) mutatedInAuth = true;
    userRow = db
      .prepare(`SELECT * FROM users WHERE id = ? LIMIT 1`)
      .get(provisioned.userId) as Record<string, unknown> | undefined;
  } else if (!userRow && parsed.role === 'customer') {
    mutatedInAuth = true;
    const fallbackPass = hashPassword(crypto.randomBytes(24).toString('hex'));
    db.prepare(
      `INSERT OR IGNORE INTO users (
         id, email, password_hash, full_name, role, gender, date_of_birth,
         preferred_location, email_verified, age_verified, age_verified_at,
         is_active, created_at, updated_at
       ) VALUES (?, ?, ?, ?, 'customer', ?, ?, ?, ?, ?, ?, 1, ?, ?)`
    ).run(
      parsed.uid,
      normalizedCookieEmail,
      fallbackPass,
      parsed.fullName,
      parsed.gender,
      parsed.dob,
      parsed.loc || 'Uyo, Akwa Ibom',
      parsed.ev ? 1 : 0,
      parsed.av ? 1 : 0,
      parsed.av ? nowIso : null,
      nowIso,
      nowIso
    );
    userRow = db
      .prepare(`SELECT * FROM users WHERE id = ? LIMIT 1`)
      .get(parsed.uid) as Record<string, unknown> | undefined;
  }

  if (mutatedInAuth) {
    await flushToSupabase([
      'users',
      'admin_users',
      'approved_emails',
      'member_profiles',
      'private_member_details',
      'profile_applications',
    ]);
  }

  const user = mapUserRow(userRow);
  if (!user) {
    return { user: null, isAdmin: false, activeMembership: null };
  }

  // Sync verified flags/location if updated in signed cookie
  if (parsed.ev && !user.emailVerified) {
    db.prepare(`UPDATE users SET email_verified = 1 WHERE id = ?`).run(user.id);
    user.emailVerified = true;
  }
  if (parsed.loc && parsed.loc !== user.preferredLocation) {
    user.preferredLocation = parsed.loc;
  }

  let isAdmin = false;
  if (user.role === 'admin') {
    const adminRow = db
      .prepare(`SELECT 1 FROM admin_users WHERE user_id = ? AND is_active = 1 LIMIT 1`)
      .get(user.id);
    isAdmin = Boolean(adminRow);
  }

  let activeMembership =
    user.role === 'customer' ? getActiveMembershipForUser(user.id) : null;

  // Hydrate HMAC-verified active 24h pass across serverless instances if needed
  if (!activeMembership && user.role === 'customer') {
    const passCookie = cookieStore.get(PASS_COOKIE_NAME)?.value;
    if (passCookie) {
      const verifiedPass = verifySignedPayload<{
        mid?: string;
        uid?: string;
        pid?: string | null;
        startsAt?: string;
        expiresAt?: string;
        durationHours?: number;
      }>(passCookie);

      if (
        verifiedPass?.mid &&
        verifiedPass.uid === user.id &&
        verifiedPass.expiresAt &&
        new Date(verifiedPass.expiresAt).getTime() > Date.now()
      ) {
        const expMs = new Date(verifiedPass.expiresAt).getTime();
        const remSec = Math.max(0, Math.floor((expMs - Date.now()) / 1000));
        if (remSec > 0) {
          db.prepare(
            `INSERT OR IGNORE INTO memberships (id, user_id, payment_id, starts_at, expires_at, duration_hours, status, created_at)
             VALUES (?, ?, ?, ?, ?, ?, 'active', ?)`
          ).run(
            verifiedPass.mid,
            user.id,
            verifiedPass.pid || null,
            verifiedPass.startsAt || nowIso,
            verifiedPass.expiresAt,
            verifiedPass.durationHours || 24,
            verifiedPass.startsAt || nowIso
          );
          activeMembership = {
            id: verifiedPass.mid,
            userId: user.id,
            paymentId: verifiedPass.pid || null,
            startsAt: verifiedPass.startsAt || nowIso,
            expiresAt: verifiedPass.expiresAt,
            durationHours: verifiedPass.durationHours || 24,
            remainingSeconds: remSec,
            status: 'active',
          };
        }
      }
    }
  }

  // Enforce cross-instance capture penalties (-30 mins on Strike 1; full revocation until new payment on Strike 2)
  if (user.role === 'customer' && activeMembership) {
    const rawPenalty = cookieStore.get(CAPTURE_PENALTY_COOKIE_NAME)?.value;
    const penalty = rawPenalty
      ? verifySignedPayload<SignedCapturePenalty>(rawPenalty)
      : null;

    if (penalty && penalty.uid === user.id) {
      const startsMs = new Date(activeMembership.startsAt).getTime();
      const matchesRevokedPass =
        penalty.mid === activeMembership.id ||
        (typeof penalty.revokedAtMs === 'number' && startsMs <= penalty.revokedAtMs);

      if (penalty.revoked && matchesRevokedPass) {
        db.prepare(
          `UPDATE memberships SET status = 'revoked', capture_strikes = 2 WHERE id = ?`
        ).run(activeMembership.id);
        activeMembership = null;
      } else if (
        penalty.strikes === 1 &&
        penalty.adjustedExpiresAt &&
        penalty.mid === activeMembership.id
      ) {
        const adjMs = new Date(penalty.adjustedExpiresAt).getTime();
        const curMs = new Date(activeMembership.expiresAt).getTime();
        if (adjMs <= Date.now()) {
          db.prepare(
            `UPDATE memberships SET status = 'revoked', expires_at = ?, capture_strikes = 1 WHERE id = ?`
          ).run(penalty.adjustedExpiresAt, activeMembership.id);
          activeMembership = null;
        } else if (adjMs < curMs) {
          db.prepare(
            `UPDATE memberships SET expires_at = ?, capture_strikes = 1 WHERE id = ?`
          ).run(penalty.adjustedExpiresAt, activeMembership.id);
          activeMembership = {
            ...activeMembership,
            expiresAt: penalty.adjustedExpiresAt,
            remainingSeconds: Math.max(0, Math.floor((adjMs - Date.now()) / 1000)),
          };
        }
      }
    }
  }

  return { user, isAdmin, activeMembership };
}
