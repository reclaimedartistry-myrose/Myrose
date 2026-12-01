'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle, ArrowRight, CheckCircle2, Loader2 } from '@/components/PremiumIcons';
import { MembershipCountdown } from '@/components/MembershipCountdown';
import { showActionToast } from '@/components/ActionToast';
import type { ActiveMembershipInfo } from '@/lib/types';

function PaymentConfirmationContent() {
  const router = useRouter();
  const sp = useSearchParams();
  const reference = sp.get('reference') || sp.get('trxref') || '';

  const [status, setStatus] = useState<'verifying' | 'verified' | 'failed'>('verifying');
  const [membership, setMembership] = useState<ActiveMembershipInfo | null>(null);
  const [amountNgn, setAmountNgn] = useState<number>(0);
  const [message, setMessage] = useState<string>('Verifying transaction securely on server...');

  useEffect(() => {
    if (!reference) {
      setStatus('failed');
      setMessage('Missing payment reference.');
      return;
    }

    fetch(`/api/payments/verify?reference=${encodeURIComponent(reference)}`, {
      cache: 'no-store',
    })
      .then((res) => res.json())
      .then(
        (data: {
          verified?: boolean;
          membership?: ActiveMembershipInfo | null;
          amountNgn?: number;
          message?: string;
          error?: string;
        }) => {
          if (data.verified && data.membership) {
            setStatus('verified');
            setMembership(data.membership);
            setAmountNgn(data.amountNgn || 0);
            setMessage(data.message || 'Payment verified.');
            showActionToast({
              tone: 'success',
              title: '24-Hour Discovery Pass activated!',
              detail: 'Full verified Rose discovery is now unlocked.',
            });
            router.refresh();
            setTimeout(() => {
              router.replace('/discover?toast=pass_activated');
            }, 1100);
          } else {
            setStatus('failed');
            setMessage(data.message || data.error || 'Payment could not be verified.');
          }
        }
      )
      .catch(() => {
        setStatus('failed');
        setMessage('Network error while verifying transaction.');
      });
  }, [reference, router]);

  return (
    <section className="mx-auto max-w-lg px-3 pb-8 pt-4 sm:px-6">
      <div className="velvet-stage rounded-[32px] p-7 text-center sm:p-9">
        {status === 'verifying' && (
          <>
            <Loader2 className="mx-auto h-11 w-11 animate-spin text-[#FDA4BA]" />
            <h1 className="mt-4 text-2xl font-semibold text-white">Verifying Your Payment</h1>
            <p className="mt-2 text-xs text-[#FFD4E0]/85">{message}</p>
          </>
        )}

        {status === 'verified' && membership && (
          <>
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-emerald-400/40 bg-emerald-950/60 text-emerald-300">
              <CheckCircle2 className="h-9 w-9" />
            </div>
            <span className="mt-4 inline-block text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-300">
              Server Verification Complete
            </span>
            <h1 className="mt-1 text-2xl font-semibold text-white sm:text-3xl">
              Your Discovery Pass Is Active
            </h1>
            <p className="mt-2 text-xs text-[#FFE4EC]/85">
              Payment of <strong className="text-white">₦{amountNgn.toLocaleString()}</strong> (Ref:{' '}
              <code className="font-mono text-[11px] text-white">{reference}</code>) confirmed.
            </p>

            <div className="mt-6 flex justify-center">
              <MembershipCountdown expiresAt={membership.expiresAt} />
            </div>

            <p className="mt-3 text-[11px] text-[#FFD4E0]/70">
              Valid until {new Date(membership.expiresAt).toLocaleString()}
            </p>

            <div className="mt-7 flex flex-col gap-2.5">
              <Link href="/discover" className="btn-burgundy w-full py-4 text-sm">
                Enter Member Discovery
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/account/memberships" className="btn-outline-rose w-full py-2.5 text-xs">
                View Receipt &amp; History
              </Link>
            </div>
          </>
        )}

        {status === 'failed' && (
          <>
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-rose-400/40 bg-rose-950/60 text-rose-300">
              <AlertCircle className="h-9 w-9" />
            </div>
            <h1 className="mt-4 text-2xl font-semibold text-white">Payment Not Confirmed</h1>
            <p className="mt-2 text-xs text-[#FFE4EC]/85">{message}</p>
            <div className="mt-7 flex flex-col gap-2.5">
              <Link href="/membership/paywall" className="btn-burgundy w-full py-3.5">
                Return to Daily Pass
              </Link>
              <Link href="/contact" className="text-xs font-medium text-[#FDA4BA] hover:text-white">
                Need assistance? Contact Support
              </Link>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

export default function PaymentConfirmationPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-xs text-white/70">Verifying...</div>}>
      <PaymentConfirmationContent />
    </Suspense>
  );
}
