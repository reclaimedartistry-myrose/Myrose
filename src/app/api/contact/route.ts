import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/auth';
import { getPlatformSettings } from '@/lib/db';
import { checkRateLimit, sanitizeText } from '@/lib/security';
import { sendPlatformNotification } from '@/lib/email';

export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for') || 'local';
  const rl = checkRateLimit(`contact:${ip}`, 6, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Please wait ${rl.retryAfterSeconds}s before sending another message.` },
      { status: 429 }
    );
  }

  const ctx = await getAuthContext();
  const body = (await req.json()) as {
    name?: string;
    email?: string;
    topic?: string;
    message?: string;
  };

  const name = sanitizeText(body.name, 100);
  const email = sanitizeText(body.email, 120).toLowerCase();
  const topic = sanitizeText(body.topic, 120);
  const message = sanitizeText(body.message, 2000);

  if (!name || !email.includes('@') || !topic || message.length < 10) {
    return NextResponse.json(
      { error: 'Please complete your name, email, inquiry topic, and message.' },
      { status: 400 }
    );
  }

  const settings = getPlatformSettings();
  await sendPlatformNotification({
    userId: ctx.user?.id || null,
    recipientEmail: settings.adminEmail,
    eventType: 'support_inquiry',
    subject: `[My Rose Support] ${topic} — from ${name}`,
    bodyText: `Sender: ${name} (${email})\nTopic: ${topic}\n\nMessage:\n${message}`,
  });

  return NextResponse.json({
    ok: true,
    message:
      'Your message has been delivered to our Akwa Ibom concierge & support desk. We will reply to your email shortly.',
  });
}
