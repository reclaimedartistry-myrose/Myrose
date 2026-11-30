import { NextRequest, NextResponse } from 'next/server';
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
      data?: { reference?: string };
    };

    if (event.event === 'charge.success' && event.data?.reference) {
      await verifyAndActivatePayment(event.data.reference);
    }

    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json({ error: 'Malformed webhook payload.' }, { status: 400 });
  }
}
