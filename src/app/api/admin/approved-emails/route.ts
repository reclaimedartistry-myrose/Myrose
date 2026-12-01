import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/auth';
import { getDb, listApprovedEmails, recordAuditLog } from '@/lib/db';
import { sanitizeText } from '@/lib/security';
import { sendPlatformNotification } from '@/lib/email';

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx.user || !ctx.isAdmin) {
    return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 });
  }

  return NextResponse.json({ approvedEmails: listApprovedEmails() });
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

  const db = getDb();
  const nowIso = new Date().toISOString();

  const existing = db
    .prepare(`SELECT * FROM approved_emails WHERE email = ? LIMIT 1`)
    .get(email) as Record<string, unknown> | undefined;

  if (existing && String(existing.status) === 'registered') {
    return NextResponse.json(
      { error: 'This email has already registered a member account.' },
      { status: 409 }
    );
  }

  let recordId = existing ? String(existing.id) : crypto.randomUUID();
  if (existing) {
    db.prepare(
      `UPDATE approved_emails SET status = 'awaiting_registration', notes = ?, added_by = ? WHERE id = ?`
    ).run(notes || null, ctx.user.id, recordId);
  } else {
    db.prepare(
      `INSERT INTO approved_emails (id, email, notes, status, added_by, created_at)
       VALUES (?, ?, ?, 'awaiting_registration', ?, ?)`
    ).run(recordId, email, notes || null, ctx.user.id, nowIso);
  }

  recordAuditLog(ctx.user.id, 'authorise_member_email', 'approved_emails', recordId, {
    email,
    notes,
  });

  await sendPlatformNotification({
    recipientEmail: email,
    eventType: 'member_authorised',
    subject: 'You Have Been Authorised to Join My Rose',
    bodyText: `Your email address (${email}) has been pre-approved by the My Rose Administrator.\n\nVisit the Member Registration page to verify your email, create your account, and complete your profile application.`,
    actionUrl: `${req.nextUrl.origin}/member/register?email=${encodeURIComponent(email)}`,
  });

  return NextResponse.json({
    ok: true,
    approvedEmails: listApprovedEmails(),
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

  return NextResponse.json({ ok: true, approvedEmails: listApprovedEmails() });
}
