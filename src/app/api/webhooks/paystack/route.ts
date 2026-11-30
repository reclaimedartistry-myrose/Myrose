import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { verifyAndActivatePayment, verifyPaystackWebhookHmac } from '@/lib/paystack';

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get('x-paystack-signature');

  if (!verifyPaystackWebhookHmac(rawBody, signature)) {
    return NextResponse.json({ error: 'Invalid Paystack webhook signature.' }, { status: 401 });
  }

  try {
    const event = JSON.parse(rawBody) as {
      event?: string;
      data?: {
        reference?: string;
        channel?: string;
        metadata?: {
          kind?: string;
          booking_id?: string;
          booking_code?: string;
        };
      };
    };

    if (event.event === 'charge.success' && event.data?.reference) {
      const ref = event.data.reference;
      if (event.data.metadata?.kind === 'rose_booking') {
        const db = getDb();
        const nowIso = new Date().toISOString();
        db.prepare(
          `UPDATE payments
           SET status = 'success',
               channel = ?,
               gateway_settled = 1,
               paystack_response_json = ?,
               verified_at = ?
           WHERE reference = ?`
        ).run(event.data.channel || 'card', JSON.stringify(event.data), nowIso, ref);

        db.prepare(
          `UPDATE rose_bookings
           SET payment_status = 'paid_online',
               booking_status = 'confirmed',
               updated_at = ?
           WHERE payment_reference = ? OR booking_code = ?`
        ).run(nowIso, ref, event.data.metadata?.booking_code || '');
      } else {
        await verifyAndActivatePayment(ref);
      }
    }

    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json({ error: 'Malformed webhook payload.' }, { status: 400 });
  }
}
