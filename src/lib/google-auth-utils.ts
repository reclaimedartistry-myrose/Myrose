import 'server-only';
import { NextRequest, NextResponse } from 'next/server';
import { createSessionCookie, PASS_COOKIE_NAME, SESSION_COOKIE_NAME } from '@/lib/auth';
import { getActiveMembershipForUser } from '@/lib/db';
import { sanitizeText, signPayload } from '@/lib/security';

const SESSION_MAX_AGE_SEC = 14 * 24 * 3600;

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
    return '/member/dashboard';
  }

  // Customer: advance smoothly to requested page or next stage (/discover or /membership/paywall)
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
  }

  return { hasActivePass };
}
