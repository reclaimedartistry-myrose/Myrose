import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/auth';
import { getDb, getPlatformSettings } from '@/lib/db';
import { checkRateLimit, sanitizeText } from '@/lib/security';
import { sendPlatformNotification } from '@/lib/email';
import { flushToSupabase } from '@/lib/supabase/persistence';

export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for') || 'local';
  const rl = checkRateLimit(`report:${ip}`, 8, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many reports submitted. Please wait ${rl.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  const ctx = await getAuthContext();
  const body = (await req.json()) as {
    reportedProfileId?: string;
    category?: string;
    description?: string;
    contactEmail?: string;
  };

  const category = sanitizeText(body.category, 100);
  const description = sanitizeText(body.description, 1500);
  if (!category || description.length < 10) {
    return NextResponse.json(
      { error: 'Please select a category and provide at least 10 characters of detail.' },
      { status: 400 }
    );
  }

  const db = getDb();
  const nowIso = new Date().toISOString();
  const reportId = crypto.randomUUID();

  let validProfileId: string | null = null;
  if (body.reportedProfileId) {
    const p = db
      .prepare(`SELECT id FROM member_profiles WHERE id = ? LIMIT 1`)
      .get(body.reportedProfileId) as { id: string } | undefined;
    validProfileId = p?.id || null;
  }

  db.prepare(
    `INSERT INTO reports (id, reporter_user_id, reported_profile_id, category, description, status, created_at)
     VALUES (?, ?, ?, ?, ?, 'open', ?)`
  ).run(reportId, ctx.user?.id || null, validProfileId, category, description, nowIso);

  const settings = getPlatformSettings();
  await sendPlatformNotification({
    recipientEmail: settings.adminEmail,
    eventType: 'support_inquiry',
    subject: `Safety & Moderation Report [${category}]`,
    bodyText: `A new moderation report has been filed.\nCategory: ${category}\nReporter: ${ctx.user?.email || sanitizeText(body.contactEmail, 120) || 'Visitor'}\nDetails: ${description}`,
    actionUrl: `${req.nextUrl.origin}/admin/profiles`,
  });

  await flushToSupabase(['reports', 'notifications']);

  return NextResponse.json({
    ok: true,
    reportId,
    message:
      'Thank you. Your report has been received by the My Rose Trust & Safety team and will be reviewed promptly.',
  });
}
