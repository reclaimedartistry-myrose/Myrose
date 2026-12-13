'use client';

import { useEffect, useState } from 'react';
import {
  CalendarHeart,
  Clock,
  CreditCard,
  Minus,
  Plus,
} from '@/components/PremiumIcons';
import {
  MAX_BOOKING_DAYS,
  MIN_BOOKING_DAYS,
  clampBookingDays,
  formatBookingDurationType,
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

const DAY_PRESETS = [1, 2, 3, 5, 7];

export function ProfileBookingCard({ profile, viewerEmail = '' }: ProfileBookingCardProps) {
  const [open, setOpen] = useState(false);
  const [bookingType, setBookingType] = useState<BookingDurationType>('short_time');
  const [bookingDays, setBookingDays] = useState<number>(1);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, [profile.availabilityStatus, profile.bookedUntil]);

  const liveAvail = getLiveRoseAvailability(profile, nowMs);
  const effectiveDays = bookingType === 'overnight' ? bookingDays : 1;
  const activeBasePrice =
    bookingType === 'overnight'
      ? profile.overnightPriceNgn * effectiveDays
      : profile.shortTimePriceNgn;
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
              <span className="block truncate text-[10px] text-[#FFD4E0]/75">few hours</span>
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
              <span className="block truncate text-[10px] text-[#FFD4E0]/75">per night / day</span>
            </button>
          </div>
        </div>

        {/* Number of Days Selector — Appears ONLY When Overnight Is Selected */}
        {bookingType === 'overnight' && (
          <div className="mt-3 rounded-2xl border border-white/15 bg-black/30 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#FDA4BA]">
                  Number of Days
                </p>
                <p className="mt-0.5 truncate text-xs font-semibold text-white">
                  {formatBookingDurationType(bookingType, bookingDays)} —{' '}
                  <span className="tabular-nums text-[#FFD4E0]">
                    ₦{activeBasePrice.toLocaleString()}
                  </span>
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Decrease number of days"
                  disabled={bookingDays <= MIN_BOOKING_DAYS}
                  onClick={() => setBookingDays((d) => clampBookingDays(d - 1))}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white transition hover:bg-white/20 disabled:opacity-40"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="min-w-[3.75rem] text-center text-xs font-bold tabular-nums text-white">
                  {bookingDays} {bookingDays === 1 ? 'Day' : 'Days'}
                </span>
                <button
                  type="button"
                  aria-label="Increase number of days"
                  disabled={bookingDays >= MAX_BOOKING_DAYS}
                  onClick={() => setBookingDays((d) => clampBookingDays(d + 1))}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white transition hover:bg-white/20 disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="mt-2 flex flex-wrap gap-1.5">
              {DAY_PRESETS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setBookingDays(d)}
                  className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold tabular-nums transition ${
                    bookingDays === d
                      ? 'border-white/70 bg-[#E11D48] text-white'
                      : 'border-white/15 bg-white/[0.05] text-[#FFD4E0] hover:border-white/35'
                  }`}
                >
                  {d} {d === 1 ? 'Day' : 'Days'}
                </button>
              ))}
            </div>
          </div>
        )}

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
        initialBookingDays={bookingDays}
        defaultEmail={viewerEmail}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
