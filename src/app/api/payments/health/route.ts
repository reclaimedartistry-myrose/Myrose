import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getPaystackSecretKey, isLivePaystackConfigured } from '@/lib/paystack';
import { ensureSupabaseHydrated } from '@/lib/supabase/persistence';
import { isSupabaseAdminConfigured } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  await ensureSupabaseHydrated();
  const supabaseActive = isSupabaseAdminConfigured();
  const secretKey = getPaystackSecretKey();
  const publicKey = (process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY || '').trim();
  const liveConfigured = isLivePaystackConfigured();
  const keyMode = secretKey.startsWith('sk_live_')
    ? 'live'
    : secretKey.startsWith('sk_test_')
      ? 'test'
      : 'sandbox_fallback';

  if (!liveConfigured) {
    return NextResponse.json({
      ok: true,
      supabaseActive,
      mode: keyMode,
      liveConfigured: false,
      publicKeyConfigured: publicKey.startsWith('pk_'),
      secretKeyConfigured: false,
      message: 'Running local signed Paystack sandbox gateway (no sk_live_/sk_test_ key set in this environment).',
    });
  }

  const probeCheckout = req.nextUrl.searchParams.get('probe') === 'checkout';

  try {
    // 1. Authenticated read-only check against Paystack Nigeria API
    const bankRes = await fetch('https://api.paystack.co/bank?country=nigeria&perPage=1', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${secretKey}`,
      },
      cache: 'no-store',
    });
    const bankJson = (await bankRes.json()) as { status?: boolean; message?: string };

    let checkoutProbe: {
      tested: boolean;
      ok?: boolean;
      checkoutHost?: string | null;
      message?: string;
    } = { tested: false };

    // 2. Optional zero-charge live transaction/initialize handshake verification
    if (probeCheckout) {
      const probeRef = `MR-HEALTH-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
      const initRes = await fetch('https://api.paystack.co/transaction/initialize', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${secretKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: 'healthcheck@myrose.ng',
          amount: 300000,
          currency: 'NGN',
          reference: probeRef,
          callback_url: 'https://myrose-livid.vercel.app/payment/confirmation',
          metadata: { probe: true },
        }),
        cache: 'no-store',
      });

      const initJson = (await initRes.json()) as {
        status?: boolean;
        message?: string;
        data?: { authorization_url?: string };
      };

      let checkoutHost: string | null = null;
      if (initJson.data?.authorization_url) {
        try {
          checkoutHost = new URL(initJson.data.authorization_url).host;
        } catch {
          checkoutHost = 'checkout.paystack.com';
        }
      }

      checkoutProbe = {
        tested: true,
        ok: Boolean(initRes.ok && initJson.status && initJson.data?.authorization_url),
        checkoutHost,
        message: initJson.message || 'Unknown Paystack initialize status',
      };
    }

    const apiHealthy = Boolean(bankRes.ok && bankJson.status);

    return NextResponse.json({
      ok: apiHealthy && (!probeCheckout || Boolean(checkoutProbe.ok)),
      supabaseActive,
      mode: keyMode,
      liveConfigured: true,
      publicKeyConfigured: publicKey.startsWith('pk_live_') || publicKey.startsWith('pk_test_'),
      publicKeyMode: publicKey.startsWith('pk_live_')
        ? 'live'
        : publicKey.startsWith('pk_test_')
          ? 'test'
          : 'missing',
      secretKeyConfigured: true,
      paystackApiAuthenticated: apiHealthy,
      paystackMessage: bankJson.message || null,
      webhookEndpoint: 'https://myrose-livid.vercel.app/api/webhooks/paystack',
      checkoutProbe,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        mode: keyMode,
        liveConfigured: true,
        error: err instanceof Error ? err.message : 'Unable to reach Paystack API.',
      },
      { status: 502 }
    );
  }
}
