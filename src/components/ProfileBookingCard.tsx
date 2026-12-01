'use client';

import { useEffect, useState } from 'react';
import { CalendarHeart, Clock, CreditCard } from '@/components/PremiumIcons';
import {
  getAllBookingOptionBreakdowns,
  getLiveRoseAvailability,
} from '@/lib/booking-pricing';
import { BookRoseModal } from '@/components/BookRoseModal';
import { RoseAvailabilityBadge } from '@/components/RoseAvailabilityBadge';
import type { BookingDurationType, PublicMemberProfile } from '@/lib/types';

interface ProfileBookingCardProps {
  profile: PublicMemberProfile;
  viewerEmail?: string;
}

export function ProfileBookingCard({ profile, viewerEmail = '' }: ProfileBookingCardProps) {
  const [open, setOpen] = useState(false);
  const [bookingType, setBookingType] = useState<BookingDurationType>('short_time');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, [profile.availabilityStatus, profile.bookedUntil]);

  const liveAvail = getLiveRoseAvailability(profile, nowMs);
  const activeBasePrice =
    bookingType === 'overnight' ? profile.overnightPriceNgn : profile.shortTimePriceNgn;
  const options = getAllBookingOptionBreakdowns(activeBasePrice);

  return (
    <>
      <div className="mt-5 rounded-3xl border border-[#FF85A2]/40 bg-gradient-to-br from-[#6B0A26]/70 via-[#3B0616]/85 to-[#1D030C]/90 p-4 shadow-[0_14px_38px_rgba(0,0,0,0.45)] sm:p-5">
        {/* Live Availability Row */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/12 pb-3">
          <RoseAvailabilityBadge
            availabilityStatus={profile.availabilityStatus}
            bookedHours={profile.bookedHours}
            bookedAt={profile.bookedAt}
            bookedUntil={profile.bookedUntil}
            showBookedTimestamp
          />

          {liveAvail.isAvailable ? (
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="btn-burgundy px-4 py-2.5 text-xs sm:px-5 sm:text-sm"
            >
              <CalendarHeart className="h-4 w-4 shrink-0" />
              <span>Book {profile.nickname}</span>
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-black/40 px-3.5 py-2 text-[11px] font-semibold text-amber-200">
              <Clock className="h-3.5 w-3.5 shrink-0" />
              <span>Currently Booked</span>
            </span>
          )}
        </div>

        {/* Short Time vs Overnight Selector */}
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#FDA4BA]">
            Choose Duration: Short Time or Overnight
          </p>

          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setBookingType('short_time')}
              className={`min-w-0 rounded-2xl border p-3 text-left transition ${
                bookingType === 'short_time'
                  ? 'border-[#FF85A2] bg-[#E11D48]/30 shadow-[0_8px_20px_rgba(225,29,72,0.28)]'
                  : 'border-white/15 bg-black/30 hover:border-white/35'
              }`}
            >
              <span className="block truncate text-[10px] font-semibold uppercase tracking-wider text-[#FDA4BA]">
                Short Time
              </span>
              <span className="mt-0.5 block truncate text-base font-bold tabular-nums text-white sm:text-xl">
                ₦{profile.shortTimePriceNgn.toLocaleString()}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setBookingType('overnight')}
              className={`min-w-0 rounded-2xl border p-3 text-left transition ${
                bookingType === 'overnight'
                  ? 'border-[#FF85A2] bg-[#E11D48]/30 shadow-[0_8px_20px_rgba(225,29,72,0.28)]'
                  : 'border-white/15 bg-black/30 hover:border-white/35'
              }`}
            >
              <span className="block truncate text-[10px] font-semibold uppercase tracking-wider text-[#FDA4BA]">
                Overnight
              </span>
              <span className="mt-0.5 block truncate text-base font-bold tabular-nums text-white sm:text-xl">
                ₦{profile.overnightPriceNgn.toLocaleString()}
              </span>
            </button>
          </div>
        </div>

        {/* 3 Open Payment Options Preview */}
        <div className="mt-3.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
          {options.map((o) => (
            <button
              key={o.paymentOption}
              type="button"
              disabled={!liveAvail.isAvailable}
              onClick={() => setOpen(true)}
              className="min-w-0 rounded-2xl border border-white/15 bg-black/30 p-2.5 text-left transition hover:border-[#FF85A2]/60 hover:bg-black/45 disabled:cursor-not-allowed disabled:opacity-65"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="truncate text-[10px] font-semibold text-[#FDA4BA]">
                  {o.shortBadge}
                </span>
                <CreditCard className="h-3 w-3 shrink-0 text-white/60" />
              </div>
              <p className="mt-1 whitespace-nowrap text-sm font-bold tabular-nums text-white">
                ₦{o.totalAmountNgn.toLocaleString()}
              </p>
            </button>
          ))}
        </div>
      </div>

      <BookRoseModal
        profile={open ? profile : null}
        initialBookingType={bookingType}
        defaultEmail={viewerEmail}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
