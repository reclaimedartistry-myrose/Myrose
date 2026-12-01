import 'server-only';
import crypto from 'node:crypto';
import { getDb, getPlatformSettings } from '@/lib/db';

export type NotificationEventType =
  | 'member_authorised'
  | 'registration_completed'
  | 'email_verification'
  | 'password_reset'
  | 'application_submitted'
  | 'application_approved'
  | 'application_rejected'
  | 'corrections_requested'
  | 'profile_suspended'
  | 'profile_reactivated'
  | 'payment_confirmed'
  | 'rose_booked'
  | 'rose_booked_paid'
  | 'customer_booking_confirmed'
  | 'meetup_satisfaction_verified'
  | 'support_inquiry';

export function isResendConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.trim().length > 5);
}

export async function sendPlatformNotification(params: {
  userId?: string | null;
  recipientEmail: string;
  eventType: NotificationEventType;
  subject: string;
  bodyText: string;
  actionUrl?: string;
  otpPreview?: string;
}): Promise<{ id: string; deliveredVia: 'resend' | 'local_outbox' }> {
  const db = getDb();
  const id = crypto.randomUUID();
  const nowIso = new Date().toISOString();
  let deliveredVia: 'resend' | 'local_outbox' = 'local_outbox';

  const resendKey = process.env.RESEND_API_KEY;
  if (resendKey && resendKey.trim().length > 5) {
    try {
      const settings = getPlatformSettings();
      const fromAddress =
        process.env.EMAIL_FROM || `My Rose <${settings.adminEmail || 'notifications@myrose.ng'}>`;

      const htmlBody = `
        <div style="font-family: Georgia, serif; max-width: 560px; margin: 0 auto; padding: 32px; background: #FCF9F8; color: #1E191B; border: 1px solid #EFE4E6; border-radius: 16px;">
          <div style="font-size: 13px; letter-spacing: 0.18em; text-transform: uppercase; color: #6B1229; font-weight: bold; margin-bottom: 16px;">
            MY ROSE — Discover. Connect. Find Your Rose.
          </div>
          <h2 style="color: #1E191B; font-size: 22px; margin: 0 0 16px;">${escapeHtml(params.subject)}</h2>
          <p style="font-family: sans-serif; font-size: 15px; line-height: 1.65; color: #3D3337; white-space: pre-line;">${escapeHtml(params.bodyText)}</p>
          ${
            params.actionUrl
              ? `<div style="margin-top: 24px;">
                   <a href="${escapeHtml(params.actionUrl)}" style="display: inline-block; background: #6B1229; color: #FFFFFF; text-decoration: none; padding: 12px 24px; border-radius: 999px; font-family: sans-serif; font-size: 14px; font-weight: 600;">Continue on My Rose</a>
                 </div>`
              : ''
          }
          <hr style="border: none; border-top: 1px solid #EFE4E6; margin: 28px 0 16px;" />
          <p style="font-family: sans-serif; font-size: 12px; color: #85777C;">
            MY ROSE Verified Social Networking Platform • Akwa Ibom, Nigeria (18+)
          </p>
        </div>
      `;

      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [params.recipientEmail],
          subject: params.subject,
          text: params.bodyText,
          html: htmlBody,
        }),
      });

      if (res.ok) {
        deliveredVia = 'resend';
      }
    } catch {
      deliveredVia = 'local_outbox';
    }
  }

  db.prepare(
    `INSERT INTO notifications (
       id, user_id, recipient_email, event_type, subject, body_text,
       action_url, otp_preview, delivery_status, is_read, created_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`
  ).run(
    id,
    params.userId || null,
    params.recipientEmail.toLowerCase().trim(),
    params.eventType,
    params.subject,
    params.bodyText,
    params.actionUrl || null,
    params.otpPreview || null,
    deliveredVia,
    nowIso
  );

  return { id, deliveredVia };
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
