'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Sparkles,
} from '@/components/PremiumIcons';
import type { RoseBookingRecord } from '@/lib/types';
import { PrivacyCaptureShield } from '@/components/PrivacyCaptureShield';
import { CustomerSatisfactionCodeCard } from '@/components/CustomerSatisfactionCodeCard';
import { showActionToast } from '@/components/ActionToast';

function BookingConfirmationContent() {
  const sp = useSearchParams();
  const reference = sp.get('reference') || sp.get('trxref') || '';
  const code = sp.get('code') || '';
  const token = sp.get('token') || '';
  const cancelled = sp.get('cancelled') === '1';

  const [loading, setLoading] = useState(!cancelled);
  const [booking, setBooking] = useState<RoseBookingRecord | null>(null);
  const [error, setError] = useState<string | null>(
    cancelled ? 'Online Paystack checkout was cancelled before completion.' : null
  );

  useEffect(() => {
    if (cancelled) return;
    const qs = new URLSearchParams();
    if (reference) qs.set('reference', reference);
    if (code) qs.set('code', code);
    if (token) qs.set('token', token);

    fetch(`/api/bookings/verify?${qs.toString()}`)
      .then((r) => r.json())
      .then((data: { ok?: boolean; booking?: RoseBookingRecord; error?: string }) => {
        setLoading(false);
        if (data.ok && data.booking) {
          setBooking(data.booking);
          showActionToast({
            tone: 'success',
            title: 'Booking confirmed successfully',
            detail: 'Your private 6-digit Meet-Up Code is ready.',
          });
        } else {
          setError(data.error || 'Could not locate booking details.');
        }
      })
      .catch(() => {
        setLoading(false);
        setError('Connection error while verifying booking.');
      });
  }, [reference, code, token, cancelled]);

  if (loading) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <div className="velvet-stage rounded-3xl p-8">
          <Loader2 className="mx-auto h-10 w-10 animate-spin text-[#F43F6E]" />
          <h1 className="mt-4 text-xl font-bold text-white">Confirming Your Rose Booking...</h1>
          <p className="mt-1.5 text-xs text-[#FFD4E0]/80">
            Verifying your booking details and payment status.
          </p>
        </div>
      </div>
    );
  }

  if (error || !booking) {
    return (
      <div className="mx-auto max-w-lg px-4 py-12 text-center">
        <div className="card-rose p-6 sm:p-8">
          <AlertCircle className="mx-auto h-10 w-10 text-rose-400" />
          <h1 className="mt-3 text-xl font-bold text-white">Booking Not Completed</h1>
          <p className="mt-2 text-xs leading-relaxed text-[#FFD4E0]/85">{error}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2.5">
            <Link href="/discover" className="btn-burgundy">
              Return to Approved Roses
            </Link>
            <Link href="/account/bookings" className="btn-outline-rose">
              My Bookings
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const paymentLabel =
    booking.paymentStatus === 'paid_online'
      ? 'Paid Online via Paystack (0% Extra)'
      : booking.paymentStatus === 'due_on_arrival'
        ? 'Payment on Arrival (+10%)'
        : booking.paymentStatus === 'due_before_departure'
          ? 'Payment Before Departure (+15%)'
          : 'Awaiting Online Payment';

  return (
    <div className="mx-auto max-w-xl px-3.5 pb-24 pt-6 sm:px-6 sm:pb-12 sm:pt-10">
      <div className="velvet-stage rounded-3xl p-5 sm:rounded-[2rem] sm:p-8">
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-emerald-300/45 bg-emerald-500/20 text-emerald-300">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <p className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#FDA4BA]">
            <Sparkles className="h-3.5 w-3.5 text-[#F43F6E]" />
            Booking Confirmed
          </p>
          <h1 className="mt-1 text-2xl font-bold text-white sm:text-3xl">
            You Booked {booking.roseNickname}
          </h1>
          <p className="mt-1 font-mono text-xs text-[#FFD4E0]">
            Booking Code: <strong>{booking.bookingCode}</strong> •{' '}
            <strong>
              {booking.bookingType === 'overnight'
                ? `Overnight • ${booking.bookingDays || 1} ${(booking.bookingDays || 1) === 1 ? 'Day' : 'Days'}`
                : 'Short Time'}
            </strong>
          </p>
        </div>

        {/* Customer-Only 6-Digit Meet-Up & Satisfaction Verification Code */}
        <CustomerSatisfactionCodeCard
          code={booking.meetupVerificationCode}
          roseNickname={booking.roseNickname}
          bookingStatus={booking.bookingStatus}
          customerSatisfied={booking.customerSatisfied}
          meetupVerifiedAt={booking.meetupVerifiedAt}
        />

        {/* Summary Card */}
        <div className="mt-6 space-y-3 rounded-2xl border border-white/15 bg-black/30 p-4 text-xs sm:p-5">
          <div className="flex items-center justify-between gap-3 border-b border-white/12 pb-3">
            <div>
              <p className="text-[11px] text-[#FDA4BA]">Payment Option</p>
              <p className="mt-0.5 flex items-center gap-1.5 font-semibold text-white">
                <CreditCard className="h-3.5 w-3.5 text-[#F43F6E]" />
                {paymentLabel}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] text-[#FDA4BA]">Total Amount</p>
              <p className="mt-0.5 text-lg font-bold tabular-nums text-white">
                ₦{booking.totalAmountNgn.toLocaleString()}
              </p>
            </div>
          </div>

          <div>
            <p className="text-[11px] font-semibold text-[#FDA4BA]">
              Meeting Location (Shared with {booking.roseNickname})
            </p>
            <p className="mt-1 flex items-start gap-1.5 text-white">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F43F6E]" />
              <span>
                {booking.meetingLocationDetails} — {booking.meetingCity}
              </span>
            </p>
            {booking.preferredDateTime && (
              <p className="mt-1 flex items-center gap-1.5 text-[#FFD4E0]/85">
                <CalendarClock className="h-3.5 w-3.5 shrink-0 text-[#FDA4BA]" />
                <span>{booking.preferredDateTime}</span>
              </p>
            )}
          </div>

          <div className="border-t border-white/10 pt-3">
            <p className="text-[11px] font-semibold text-[#FDA4BA]">Your Contact Details</p>
            <div className="mt-1 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              <p className="flex items-center gap-1.5 text-white">
                <Phone className="h-3.5 w-3.5 shrink-0 text-[#F43F6E]" />
                <span>{booking.customerPhone}</span>
              </p>
              <p className="flex items-center gap-1.5 break-all text-white">
                <Mail className="h-3.5 w-3.5 shrink-0 text-[#FDA4BA]" />
                <span>{booking.customerEmail}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-[11px] text-[#FFD4E0]/75">
            <span>Rose Base Price: ₦{booking.basePriceNgn.toLocaleString()}</span>
            {booking.surchargeNgn > 0 && (
              <span>
                +{booking.surchargePercent}% Option Surcharge: ₦
                {booking.surchargeNgn.toLocaleString()}
              </span>
            )}
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          <Link href="/account/bookings" className="btn-burgundy flex-1 py-3 text-xs sm:text-sm">
            <span>View All My Bookings</span>
            <ArrowRight className="h-4 w-4 shrink-0" />
          </Link>
          <Link href="/discover" className="btn-outline-rose flex-1 py-3 text-xs sm:text-sm">
            Browse More Roses
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function BookingConfirmationPage() {
  return (
    <PrivacyCaptureShield>
      <Suspense
        fallback={
          <div className="mx-auto max-w-lg px-4 py-16 text-center text-sm text-white/80">
            Loading booking confirmation...
          </div>
        }
      >
        <BookingConfirmationContent />
      </Suspense>
    </PrivacyCaptureShield>
  );
}
