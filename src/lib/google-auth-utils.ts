import 'server-only';
import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  createSessionCookie,
  MEMBER_INVITE_COOKIE_NAME,
  PASS_COOKIE_NAME,
  SESSION_COOKIE_NAME,
} from '@/lib/auth';
import {
  ensureAuthorisedMemberAccount,
  getActiveMembershipForUser,
  getDb,
  isConfiguredAdminEmail,
  isEmailAuthorisedForMember,
  isEmailRevokedForMember,
} from '@/lib/db';
import { hashPassword, sanitizeText, signPayload, verifySignedPayload } from '@/lib/security';

const SESSION_MAX_AGE_SEC = 14 * 24 * 3600;

export function getGoogleClientId(): string {
  const clientId = (
    process.env.GOOGLE_CLIENT_ID ||
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ||
    ''
  ).trim();
  if (!clientId || clientId.length <= 5 || clientId.startsWith('your_')) {
    return '';
  }
  return clientId;
}

export function getGoogleClientSecret(): string {
  const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || '').trim();
  if (!clientSecret || clientSecret.length <= 5 || clientSecret.startsWith('your_')) {
    return '';
  }
  return clientSecret;
}

export function isGoogleClientIdConfigured(): boolean {
  return Boolean(getGoogleClientId());
}

export function isLiveGoogleOAuthConfigured(): boolean {
  return Boolean(getGoogleClientId() && getGoogleClientSecret());
}

export function sanitizeNextRedirect(nextPath: string | null | undefined): string {
  if (!nextPath || !nextPath.startsWith('/') || nextPath.startsWith('//')) {
    return '/';
  }
  return nextPath;
}

export function getRequestOrigin(req: NextRequest): string {
  const forwardedHost = req.headers.get('x-forwarded-host') || req.headers.get('host');
  const forwardedProto = req.headers.get('x-forwarded-proto');
  if (forwardedHost) {
    const cleanHost = forwardedHost.split(',')[0].trim();
    const cleanProto = forwardedProto
      ? forwardedProto.split(',')[0].trim()
      : cleanHost.startsWith('localhost') || cleanHost.startsWith('127.0.0.1')
        ? 'http'
        : 'https';
    return `${cleanProto}://${cleanHost}`;
  }
  return req.nextUrl.origin;
}

export function deriveDisplayNameFromEmail(rawName: string | undefined, email: string): string {
  const trimmed = (rawName || '').trim();
  if (trimmed.length >= 2) {
    return sanitizeText(trimmed, 120);
  }
  const localPart = email.split('@')[0] || 'Member';
  const words = localPart
    .replace(/[._-]+/g, ' ')
    .replace(/\d+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
  const formatted = words.join(' ').trim() || 'Member';
  return sanitizeText(formatted, 120);
}

export function resolvePostAuthDestination(opts: {
  role: string;
  hasActivePass: boolean;
  requestedNext?: string | null;
}): string {
  const safeNext =
    opts.requestedNext && opts.requestedNext.startsWith('/') && !opts.requestedNext.startsWith('//')
      ? opts.requestedNext
      : null;

  if (opts.role === 'admin') {
    return safeNext?.startsWith('/admin') ? safeNext : '/admin';
  }

  if (opts.role === 'member') {
    return safeNext?.startsWith('/member') ? safeNext : '/member/dashboard';
  }

  if (safeNext && safeNext !== '/' && safeNext !== '/login' && safeNext !== '/register') {
    return safeNext;
  }

  return opts.hasActivePass ? '/discover' : '/membership/paywall';
}

export async function attachSessionAndPassCookies(
  res: NextResponse,
  userId: string,
  role: string
): Promise<{ hasActivePass: boolean }> {
  const isSecure = process.env.NODE_ENV === 'production';
  const signedSession = await createSessionCookie(userId);

  res.cookies.set(SESSION_COOKIE_NAME, signedSession, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecure,
    path: '/',
    maxAge: SESSION_MAX_AGE_SEC,
  });

  res.cookies.delete('myrose_google_oauth_state');
  res.cookies.delete('myrose_google_oauth_nonce');
  res.cookies.delete(MEMBER_INVITE_COOKIE_NAME);

  let hasActivePass = false;
  if (role === 'customer') {
    const activePass = getActiveMembershipForUser(userId);
    if (activePass) {
      hasActivePass = true;
      const expiresMs = new Date(activePass.expiresAt).getTime();
      const maxAgeSec = Math.max(1, Math.floor((expiresMs - Date.now()) / 1000));
      const signedPass = signPayload({
        mid: activePass.id,
        uid: activePass.userId,
        pid: activePass.paymentId,
        startsAt: activePass.startsAt,
        expiresAt: activePass.expiresAt,
        durationHours: activePass.durationHours,
        exp: expiresMs,
      });
      res.cookies.set(PASS_COOKIE_NAME, signedPass, {
        httpOnly: true,
        sameSite: 'lax',
        secure: isSecure,
        path: '/',
        maxAge: maxAgeSec,
      });
    }
  } else {
    res.cookies.delete(PASS_COOKIE_NAME);
  }

  return { hasActivePass };
}

export function upsertVerifiedGoogleUser(opts: {
  email: string;
  rawName?: string;
  inviteToken?: string | null;
}): { userId: string; userRole: string; hasActivePass: boolean } {
  const normalizedEmail = opts.email.toLowerCase().trim();
  const fullName = deriveDisplayNameFromEmail(opts.rawName, normalizedEmail);
  const db = getDb();
  const nowIso = new Date().toISOString();

  const isConfiguredAdmin = isConfiguredAdminEmail(normalizedEmail);

  const verifiedInvite = opts.inviteToken
    ? verifySignedPayload<{ email?: string; purpose?: string }>(opts.inviteToken)
    : null;
  const hasValidInvite = Boolean(
    verifiedInvite &&
      verifiedInvite.purpose === 'member_invite' &&
      verifiedInvite.email?.toLowerCase().trim() === normalizedEmail
  );

  const existing = db
    .prepare(`SELECT id, role, is_active FROM users WHERE lower(trim(email)) = ? LIMIT 1`)
    .get(normalizedEmail) as { id: string; role: string; is_active: number } | undefined;

  if (existing && Number(existing.is_active) !== 1) {
    throw new Error('ACCOUNT_SUSPENDED');
  }

  const isRevoked =
    !isConfiguredAdmin && isEmailRevokedForMember(normalizedEmail, db);

  if (isRevoked && (hasValidInvite || existing?.role === 'member')) {
    throw new Error('ACCESS_REVOKED');
  }

  const shouldBeMember =
    !isConfiguredAdmin &&
    !isRevoked &&
    (hasValidInvite ||
      existing?.role === 'member' ||
      isEmailAuthorisedForMember(normalizedEmail, db));

  if (shouldBeMember) {
    const provisioned = ensureAuthorisedMemberAccount({
      email: normalizedEmail,
      fullName,
      existingUserId: existing?.id,
      forceAuthorise: hasValidInvite || existing?.role === 'member',
    });
    return {
      userId: provisioned.userId,
      userRole: 'member',
      hasActivePass: false,
    };
  }

  let userId: string;
  let userRole = isConfiguredAdmin ? 'admin' : 'customer';

  if (existing) {
    userId = existing.id;
    userRole = isConfiguredAdmin ? 'admin' : existing.role;
    db.prepare(
      `UPDATE users
       SET role = ?, email_verified = 1, age_verified = 1, age_verified_at = COALESCE(age_verified_at, ?), updated_at = ?
       WHERE id = ?`
    ).run(userRole, nowIso, nowIso, userId);
  } else {
    userId = crypto.randomUUID();
    const randomPassHash = hashPassword(crypto.randomBytes(24).toString('hex'));
    db.prepare(
      `INSERT INTO users (
         id, email, password_hash, full_name, role, gender, date_of_birth,
         preferred_location, email_verified, age_verified, age_verified_at,
         is_active, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, 'Prefer not to say', '1996-01-01', 'Uyo, Akwa Ibom', 1, 1, ?, 1, ?, ?)`
    ).run(userId, normalizedEmail, randomPassHash, fullName, userRole, nowIso, nowIso, nowIso);
  }

  if (userRole === 'admin') {
    db.prepare(
      `INSERT OR IGNORE INTO admin_users (id, user_id, role_level, is_active, created_at)
       VALUES (?, ?, 'super_admin', 1, ?)`
    ).run(`adm-${userId}`, userId, nowIso);
  }

  const hasActivePass =
    userRole === 'customer' ? Boolean(getActiveMembershipForUser(userId)) : false;

  return { userId, userRole, hasActivePass };
}
