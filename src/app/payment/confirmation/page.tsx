'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle, ArrowRight, CheckCircle2, Loader2 } from 'lucide-react';
import { MembershipCountdown } from '@/components/MembershipCountdown';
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
            router.refresh();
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
    <div className="mx-auto max-w-lg px-4 py-14 sm:px-6">
      <div className="card-rose p-7 text-center sm:p-9">
        {status === 'verifying' && (
          <>
            <Loader2 className="mx-auto h-12 w-12 animate-spin text-burgundy-700" />
            <h1 className="mt-4 font-serif text-3xl font-bold text-charcoal">
              Verifying Your Payment
            </h1>
            <p className="mt-2 text-sm text-charcoal-secondary">{message}</p>
          </>
        )}

        {status === 'verified' && membership && (
          <>
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-9 w-9" />
            </div>
            <span className="mt-4 inline-block text-xs font-semibold uppercase tracking-widest text-emerald-700">
              Server Verification Complete
            </span>
            <h1 className="mt-1 font-serif text-3xl font-bold text-charcoal sm:text-4xl">
              Your Discovery Pass Is Active
            </h1>
            <p className="mt-2 text-sm text-charcoal-secondary">
              Payment of <strong>₦{amountNgn.toLocaleString()}</strong> (Ref:{' '}
              <code className="font-mono text-xs">{reference}</code>) has been confirmed.
            </p>

            <div className="mt-6 flex justify-center">
              <MembershipCountdown expiresAt={membership.expiresAt} />
            </div>

            <p className="mt-3 text-xs text-charcoal-muted">
              Valid until {new Date(membership.expiresAt).toLocaleString()}
            </p>

            <div className="mt-8 flex flex-col gap-3">
              <Link href="/discover" className="btn-burgundy w-full py-4 text-base">
                Proceed to Member Discovery
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/account/memberships" className="btn-outline-rose w-full py-2.5 text-xs">
                View Payment Receipt &amp; History
              </Link>
            </div>
          </>
        )}

        {status === 'failed' && (
          <>
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-red-50 text-red-600">
              <AlertCircle className="h-9 w-9" />
            </div>
            <h1 className="mt-4 font-serif text-3xl font-bold text-charcoal">
              Payment Not Confirmed
            </h1>
            <p className="mt-2 text-sm text-charcoal-secondary">{message}</p>
            <p className="mt-2 text-xs text-charcoal-muted">
              Access is only activated following server-verified Paystack confirmation.
            </p>
            <div className="mt-7 flex flex-col gap-3">
              <Link href="/membership/paywall" className="btn-burgundy w-full py-3.5">
                Return to Membership Paywall
              </Link>
              <Link href="/contact" className="text-xs font-semibold text-burgundy-700 hover:underline">
                Need assistance? Contact Support
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default function PaymentConfirmationPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm">Verifying payment...</div>}>
      <PaymentConfirmationContent />
    </Suspense>
  );
}
