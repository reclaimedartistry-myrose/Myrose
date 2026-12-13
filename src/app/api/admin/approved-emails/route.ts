import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/auth';
import {
  ensureAuthorisedMemberAccount,
  getDb,
  isConfiguredAdminEmail,
  listApprovedEmails,
  recordAuditLog,
} from '@/lib/db';
import { getRequestOrigin } from '@/lib/google-auth-utils';
import { sanitizeText, signPayload } from '@/lib/security';
import { sendPlatformNotification } from '@/lib/email';
import { flushToSupabase } from '@/lib/supabase/persistence';

function buildSignedMemberInviteUrl(origin: string, email: string): string {
  const normalized = email.toLowerCase().trim();
  const token = signPayload({
    email: normalized,
    purpose: 'member_invite',
    exp: Date.now() + 30 * 24 * 3_600_000, // 30 days
  });
  return `${origin}/login?invite=${encodeURIComponent(token)}`;
}

function attachInviteUrls(origin: string) {
  return listApprovedEmails().map((item) => ({
    ...item,
    inviteUrl:
      item.status === 'revoked' ? undefined : buildSignedMemberInviteUrl(origin, item.email),
  }));
}

export async function GET(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx.user || !ctx.isAdmin) {
    return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 });
  }

  const origin = getRequestOrigin(req);
  return NextResponse.json({ approvedEmails: attachInviteUrls(origin) });
}

export async function POST(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx.user || !ctx.isAdmin) {
    return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 });
  }

  const body = (await req.json()) as { email?: string; notes?: string };
  const email = (body.email || '').toLowerCase().trim();
  const notes = sanitizeText(body.notes, 300);

  if (!email || !email.includes('@')) {
    return NextResponse.json(
      { error: 'Please enter a valid email address.' },
      { status: 400 }
    );
  }

  if (isConfiguredAdminEmail(email)) {
    return NextResponse.json(
      { error: 'Administrator email addresses cannot be converted into Rose Member profiles.' },
      { status: 400 }
    );
  }

  const db = getDb();
  const nowIso = new Date().toISOString();
  const origin = getRequestOrigin(req);

  const existing = db
    .prepare(`SELECT * FROM approved_emails WHERE lower(trim(email)) = ? LIMIT 1`)
    .get(email) as Record<string, unknown> | undefined;

  let recordId = existing ? String(existing.id) : crypto.randomUUID();
  if (existing) {
    const nextStatus =
      String(existing.status) === 'registered' ? 'registered' : 'awaiting_registration';
    db.prepare(
      `UPDATE approved_emails SET email = ?, status = ?, notes = COALESCE(?, notes), added_by = ? WHERE id = ?`
    ).run(email, nextStatus, notes || null, ctx.user.id, recordId);
  } else {
    db.prepare(
      `INSERT INTO approved_emails (id, email, notes, status, added_by, created_at)
       VALUES (?, ?, ?, 'awaiting_registration', ?, ?)`
    ).run(recordId, email, notes || null, ctx.user.id, nowIso);
  }

  // Immediately provision (or upgrade) her Rose Member account & profile shell so
  // Administrators can view her profile right away — even before she completes first sign-in.
  const existingUser = db
    .prepare(`SELECT id, full_name, role, password_hash FROM users WHERE lower(trim(email)) = ? LIMIT 1`)
    .get(email) as
    | { id: string; full_name?: string; role: string; password_hash?: string }
    | undefined;

  const hasSignedInBefore = Boolean(
    existingUser &&
      existingUser.role !== 'admin' &&
      String(existingUser.password_hash || '') !== '__AWAITING_FIRST_SIGN_IN__'
  );

  if (!existingUser || existingUser.role !== 'admin') {
    ensureAuthorisedMemberAccount({
      email,
      fullName: existingUser?.full_name || null,
      existingUserId: existingUser?.id || null,
      forceAuthorise: hasSignedInBefore,
      keepAwaitingRegistration: !hasSignedInBefore && String(existing?.status || '') !== 'registered',
    });
  }

  const inviteUrl = buildSignedMemberInviteUrl(origin, email);

  recordAuditLog(ctx.user.id, 'authorise_member_email', 'approved_emails', recordId, {
    email,
    notes,
    upgradedExistingUser: Boolean(existingUser),
  });

  await sendPlatformNotification({
    recipientEmail: email,
    eventType: 'member_authorised',
    subject: 'You Have Been Authorised to Join My Rose',
    bodyText: `Your email address (${email}) has been authorised by the My Rose Administrator.\n\nClick the button below to sign in directly to your Rose Member Profile.`,
    actionUrl: inviteUrl,
  });

  await flushToSupabase([
    'users',
    'approved_emails',
    'member_profiles',
    'private_member_details',
    'profile_applications',
    'notifications',
    'audit_logs',
  ]);

  return NextResponse.json({
    ok: true,
    inviteUrl,
    upgradedExistingUser: Boolean(existingUser),
    approvedEmails: attachInviteUrls(origin),
  });
}

export async function DELETE(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx.user || !ctx.isAdmin) {
    return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 });
  }

  const id = req.nextUrl.searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'Record id is required.' }, { status: 400 });
  }

  const db = getDb();
  const row = db
    .prepare(`SELECT * FROM approved_emails WHERE id = ? LIMIT 1`)
    .get(id) as Record<string, unknown> | undefined;

  if (!row) {
    return NextResponse.json({ error: 'Record not found.' }, { status: 404 });
  }

  if (String(row.status) === 'registered') {
    return NextResponse.json(
      { error: 'Cannot remove email authorisation after registration; suspend the member profile instead.' },
      { status: 400 }
    );
  }

  db.prepare(`UPDATE approved_emails SET status = 'revoked' WHERE id = ?`).run(id);
  recordAuditLog(ctx.user.id, 'revoke_member_email', 'approved_emails', id, {
    email: row.email,
  });

  await flushToSupabase(['approved_emails', 'audit_logs']);

  const origin = getRequestOrigin(req);
  return NextResponse.json({ ok: true, approvedEmails: attachInviteUrls(origin) });
}
