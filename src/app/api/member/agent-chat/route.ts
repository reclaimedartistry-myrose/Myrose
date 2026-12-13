import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/auth';
import {
  createAgentSupportMessage,
  getDb,
  getPlatformSettings,
  listAgentMessagesForMember,
} from '@/lib/db';
import { sanitizeText } from '@/lib/security';
import { sendPlatformNotification } from '@/lib/email';
import { flushToSupabase } from '@/lib/supabase/persistence';

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx.user || ctx.user.role !== 'member') {
    return NextResponse.json({ error: 'Member authentication required.' }, { status: 401 });
  }

  return NextResponse.json({
    ok: true,
    messages: listAgentMessagesForMember(ctx.user.id),
  });
}

export async function POST(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx.user || ctx.user.role !== 'member') {
    return NextResponse.json({ error: 'Member authentication required.' }, { status: 401 });
  }

  const body = (await req.json()) as { topic?: string; message?: string };
  const topic = sanitizeText(body.topic || 'General Assistance', 80) || 'General Assistance';
  const message = sanitizeText(body.message || '', 1200);

  if (message.length < 3) {
    return NextResponse.json(
      { error: 'Please type a short message so our agent knows how to help you.' },
      { status: 400 }
    );
  }

  const db = getDb();
  const prof = db
    .prepare(`SELECT nickname FROM member_profiles WHERE user_id = ? LIMIT 1`)
    .get(ctx.user.id) as { nickname?: string } | undefined;

  const nickname = prof?.nickname || ctx.user.fullName;
  const saved = createAgentSupportMessage({
    userId: ctx.user.id,
    memberNickname: nickname,
    memberEmail: ctx.user.email,
    topic,
    message,
  });

  const settings = getPlatformSettings();
  await sendPlatformNotification({
    userId: null,
    recipientEmail: settings.adminEmail || 'artistryreclaimed@gmail.com',
    eventType: 'support_inquiry',
    subject: `[Rose Agent Desk] ${nickname} — ${topic}`,
    bodyText: `Rose: ${nickname} (${ctx.user.email})\nTopic: ${topic}\n\nMessage:\n${message}`,
    actionUrl: '/admin',
  });

  await flushToSupabase(['agent_support_messages', 'notifications']);

  return NextResponse.json({
    ok: true,
    entry: saved,
    messages: listAgentMessagesForMember(ctx.user.id),
  });
}
