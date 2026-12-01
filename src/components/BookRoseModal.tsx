'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  CalendarClock,
  Check,
  Clock,
  CreditCard,
  Lock,
  Mail,
  MapPin,
  Minus,
  Phone,
  Plus,
  Sparkles,
  X,
} from '@/components/PremiumIcons';
import {
  MAX_BOOKING_DAYS,
  MIN_BOOKING_DAYS,
  clampBookingDays,
  formatBookingDurationType,
  getAllBookingOptionBreakdowns,
  getLiveRoseAvailability,
} from '@/lib/booking-pricing';
import { RoseAvailabilityBadge } from '@/components/RoseAvailabilityBadge';
import type {
  BookingDurationType,
  BookingPaymentOption,
  PublicMemberProfile,
} from '@/lib/types';

interface BookRoseModalProps {
  profile: PublicMemberProfile | null;
  initialBookingType?: BookingDurationType;
  initialBookingDays?: number;
  defaultEmail?: string;
  onClose: () => void;
}

const CITY_SUGGESTIONS = [
  'Uyo, Akwa Ibom',
  'Ewet Housing / Shelter Afrique, Uyo',
  'Eket, Akwa Ibom',
  'Ikot Ekpene, Akwa Ibom',
  'Oron, Akwa Ibom',
  'Port Harcourt, Rivers',
  'Calabar, Cross River',
  'Lagos / Abuja',
];

const DAY_PRESETS = [1, 2, 3, 4, 5, 7];

export function BookRoseModal({
  profile,
  initialBookingType = 'short_time',
  initialBookingDays = 1,
  defaultEmail = '',
  onClose,
}: BookRoseModalProps) {
  const [bookingType, setBookingType] = useState<BookingDurationType>(initialBookingType);
  const [bookingDays, setBookingDays] = useState<number>(() =>
    clampBookingDays(initialBookingDays)
  );
  const [meetingCity, setMeetingCity] = useState('Uyo, Akwa Ibom');
  const [meetingLocationDetails, setMeetingLocationDetails] = useState('');
  const [preferredDateTime, setPreferredDateTime] = useState('');
  const [customerEmail, setCustomerEmail] = useState(defaultEmail);
  const [customerPhone, setCustomerPhone] = useState('');
  const [specialNotes, setSpecialNotes] = useState('');
  const [paymentOption, setPaymentOption] = useState<BookingPaymentOption>('pay_now');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setBookingType(initialBookingType);
  }, [initialBookingType]);

  useEffect(() => {
    setBookingDays(clampBookingDays(initialBookingDays));
  }, [initialBookingDays]);

  useEffect(() => {
    if (profile) {
      setMeetingCity(profile.generalLocation || 'Uyo, Akwa Ibom');
      if (defaultEmail) setCustomerEmail(defaultEmail);
      setError(null);
      setNowMs(Date.now());
    }
  }, [profile, defaultEmail]);

  if (!profile || !mounted) return null;

  const liveAvail = getLiveRoseAvailability(profile, nowMs);
  const effectiveDays = bookingType === 'overnight' ? bookingDays : 1;
  const activeBasePrice =
    bookingType === 'overnight'
      ? profile.overnightPriceNgn * effectiveDays
      : profile.shortTimePriceNgn;
  const durationSummary = formatBookingDurationType(
    bookingType,
    bookingType === 'overnight' ? bookingDays : null
  );
  const options = getAllBookingOptionBreakdowns(activeBasePrice);
  const selectedPricing =
    options.find((o) => o.paymentOption === paymentOption) || options[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!liveAvail.isAvailable) {
      setError(`${profile.nickname} is currently ${liveAvail.statusLabel}.`);
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profileId: profile.id,
          bookingType,
          bookingDays: bookingType === 'overnight' ? bookingDays : 1,
          meetingCity,
          meetingLocationDetails,
          preferredDateTime,
          customerEmail,
          customerPhone,
          specialNotes,
          paymentOption,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        requiresPaystack?: boolean;
        authorizationUrl?: string;
        redirectUrl?: string;
      };

      if (!res.ok || !data.ok) {
        setSubmitting(false);
        setError(data.error || 'Unable to complete booking.');
        return;
      }

      if (data.requiresPaystack && data.authorizationUrl) {
        window.location.href = data.authorizationUrl;
        return;
      }

      if (data.redirectUrl) {
        const sep = data.redirectUrl.includes('?') ? '&' : '?';
        window.location.href = `${data.redirectUrl}${sep}toast=booking_confirmed`;
        return;
      }
    } catch {
      setSubmitting(false);
      setError('Connection error while submitting your booking.');
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Book ${profile.nickname}`}
      data-protected-rose-stage="true"
      className="rose-protected-scope fixed inset-0 z-[90] flex h-[100dvh] max-h-[100dvh] w-[100vw] max-w-[100vw] items-end justify-center overflow-hidden bg-black/82 p-0 backdrop-blur-md sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative max-h-[88dvh] w-full max-w-xl overflow-y-auto overscroll-contain rounded-t-[2rem] border border-[#FF85A2]/35 bg-gradient-to-b from-[#2A0712] via-[#19040B] to-[#0D0206] p-4 shadow-[0_24px_70px_rgba(0,0,0,0.88)] sm:rounded-[2rem] sm:p-6"
      >
        {/* Top Close + Rose Summary Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/12 pb-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-2xl border border-white/25 bg-[#3A0918]">
              {profile.primaryPhotoUrl ? (
                <img
                  src={profile.primaryPhotoUrl}
                  alt={profile.nickname}
                  draggable={false}
                  className="rose-media-armor h-full w-full object-cover object-top"
                />
              ) : null}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#FDA4BA]">
                  <Sparkles className="h-3 w-3 text-[#F43F6E]" />
                  Book Verified Rose
                </span>
                <RoseAvailabilityBadge
                  availabilityStatus={profile.availabilityStatus}
                  bookedHours={profile.bookedHours}
                  bookedAt={profile.bookedAt}
                  bookedUntil={profile.bookedUntil}
                  compact
                />
              </div>
              <h3 className="truncate text-lg font-bold text-white">
                {profile.nickname}, {profile.age}
              </h3>
              <p className="truncate text-xs text-[#FFD4E0]/85">
                Short: <strong>₦{profile.shortTimePriceNgn.toLocaleString()}</strong> • Overnight:{' '}
                <strong>₦{profile.overnightPriceNgn.toLocaleString()}</strong>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking modal"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!liveAvail.isAvailable ? (
          <div className="mt-4 rounded-2xl border border-amber-400/40 bg-amber-950/55 p-4 text-center">
            <Clock className="mx-auto h-7 w-7 text-amber-300" />
            <p className="mt-2 text-sm font-bold text-amber-100">{liveAvail.statusLabel}</p>
            <p className="mt-1 text-xs leading-relaxed text-amber-100/85">
              {profile.nickname} is currently in an active booking and will automatically become
              available again when her timer finishes.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="btn-outline-rose mt-4 px-5 py-2 text-xs"
            >
              Browse Available Roses
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            {/* Step 1: Choose Short Time vs Overnight (+ Number of Days for Overnight) */}
            <div className="rounded-2xl border border-white/12 bg-black/25 p-3.5">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-white">
                <Clock className="h-3.5 w-3.5 shrink-0 text-[#F43F6E]" />
                <span>1. Choose Duration (Short Time or Overnight)</span>
              </p>

              <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setBookingType('short_time')}
                  className={`min-w-0 rounded-2xl border p-3 text-left transition ${
                    bookingType === 'short_time'
                      ? 'border-[#FF85A2] bg-gradient-to-r from-[#8C0E31]/70 to-[#4D071B]/80 shadow-[0_8px_22px_rgba(225,29,72,0.28)]'
                      : 'border-white/14 bg-white/[0.03] hover:border-white/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate text-xs font-semibold text-white">Short Time</span>
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                        bookingType === 'short_time'
                          ? 'border-white bg-[#F43F6E] text-white'
                          : 'border-white/30 bg-black/30 text-transparent'
                      }`}
                    >
                      <Check className="h-2.5 w-2.5" />
                    </span>
                  </div>
                  <p className="mt-1 text-base font-bold tabular-nums text-white sm:text-lg">
                    ₦{profile.shortTimePriceNgn.toLocaleString()}
                  </p>
                  <p className="text-[10px] text-[#FFD4E0]/75">few hours</p>
                </button>

                <button
                  type="button"
                  onClick={() => setBookingType('overnight')}
                  className={`min-w-0 rounded-2xl border p-3 text-left transition ${
                    bookingType === 'overnight'
                      ? 'border-[#FF85A2] bg-gradient-to-r from-[#8C0E31]/70 to-[#4D071B]/80 shadow-[0_8px_22px_rgba(225,29,72,0.28)]'
                      : 'border-white/14 bg-white/[0.03] hover:border-white/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate text-xs font-semibold text-white">Overnight</span>
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                        bookingType === 'overnight'
                          ? 'border-white bg-[#F43F6E] text-white'
                          : 'border-white/30 bg-black/30 text-transparent'
                      }`}
                    >
                      <Check className="h-2.5 w-2.5" />
                    </span>
                  </div>
                  <p className="mt-1 text-base font-bold tabular-nums text-white sm:text-lg">
                    ₦{profile.overnightPriceNgn.toLocaleString()}
                  </p>
                  <p className="text-[10px] text-[#FFD4E0]/75">per night / day</p>
                </button>
              </div>

              {/* Number of Days Control — Appears ONLY When Overnight Is Clicked */}
              {bookingType === 'overnight' && (
                <div className="mt-3 rounded-2xl border border-white/12 bg-black/35 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <label
                        htmlFor="booking-days-input"
                        className="block text-[11px] font-semibold text-[#FFD4E0]"
                      >
                        Number of Days ({MIN_BOOKING_DAYS}–{MAX_BOOKING_DAYS} days)
                      </label>
                      <p className="mt-0.5 text-[11px] tabular-nums text-[#FDA4BA]">
                        ₦{profile.overnightPriceNgn.toLocaleString()} × {bookingDays}{' '}
                        {bookingDays === 1 ? 'day' : 'days'} ={' '}
                        <strong className="text-white">
                          ₦{activeBasePrice.toLocaleString()}
                        </strong>
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        aria-label="Decrease days"
                        disabled={bookingDays <= MIN_BOOKING_DAYS}
                        onClick={() => setBookingDays((d) => clampBookingDays(d - 1))}
                        className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white transition hover:bg-white/20 disabled:opacity-40"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <input
                        id="booking-days-input"
                        type="number"
                        min={MIN_BOOKING_DAYS}
                        max={MAX_BOOKING_DAYS}
                        value={bookingDays}
                        onChange={(e) => setBookingDays(clampBookingDays(e.target.value))}
                        className="h-9 w-14 rounded-xl border border-white/20 bg-black/50 text-center text-sm font-bold tabular-nums text-white focus:border-[#FF85A2] focus:outline-none"
                      />
                      <button
                        type="button"
                        aria-label="Increase days"
                        disabled={bookingDays >= MAX_BOOKING_DAYS}
                        onClick={() => setBookingDays((d) => clampBookingDays(d + 1))}
                        className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white transition hover:bg-white/20 disabled:opacity-40"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {DAY_PRESETS.map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setBookingDays(d)}
                        className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold tabular-nums transition ${
                          bookingDays === d
                            ? 'border-white/70 bg-[#E11D48] text-white'
                            : 'border-white/15 bg-white/[0.04] text-[#FFD4E0] hover:border-white/35'
                        }`}
                      >
                        {d} {d === 1 ? 'Day' : 'Days'}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Step 2: Meeting Location */}
            <div className="rounded-2xl border border-white/12 bg-black/25 p-3.5">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-white">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#F43F6E]" />
                <span>2. Where Should {profile.nickname} Come &amp; Meet You?</span>
              </p>

              <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-[#FFD4E0]">
                    City / Area *
                  </label>
                  <input
                    type="text"
                    required
                    list="myrose-city-list"
                    value={meetingCity}
                    onChange={(e) => setMeetingCity(e.target.value)}
                    placeholder="e.g., Uyo, Akwa Ibom"
                    className="input-rose py-2.5 text-xs sm:text-sm"
                  />
                  <datalist id="myrose-city-list">
                    {CITY_SUGGESTIONS.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-medium text-[#FFD4E0]">
                    Preferred Date &amp; Time
                  </label>
                  <div className="relative">
                    <CalendarClock className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#FDA4BA]" />
                    <input
                      type="text"
                      value={preferredDateTime}
                      onChange={(e) => setPreferredDateTime(e.target.value)}
                      placeholder="e.g., Tonight 8:30 PM"
                      className="input-rose py-2.5 pl-9 text-xs sm:text-sm"
                    />
                  </div>
                </div>
              </div>

              <div className="mt-2.5">
                <label className="mb-1 block text-[11px] font-medium text-[#FFD4E0]">
                  Exact Meeting Venue / Hotel / Lounge / Address *
                </label>
                <textarea
                  rows={2}
                  required
                  value={meetingLocationDetails}
                  onChange={(e) => setMeetingLocationDetails(e.target.value)}
                  placeholder="Enter the exact hotel, lounge, apartment, or landmark where she should come and meet you..."
                  className="input-rose py-2.5 text-xs sm:text-sm"
                />
              </div>
            </div>

            {/* Step 3: Customer Contact Details (Email & Phone) */}
            <div className="rounded-2xl border border-white/12 bg-black/25 p-3.5">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-white">
                <Phone className="h-3.5 w-3.5 shrink-0 text-[#F43F6E]" />
                3. Your Contact Details (Email &amp; Phone Number)
              </p>

              <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-[#FFD4E0]">
                    Your Email Address *
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#FDA4BA]" />
                    <input
                      type="email"
                      required
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="input-rose py-2.5 pl-9 text-xs sm:text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-medium text-[#FFD4E0]">
                    Your Phone / WhatsApp Number *
                  </label>
                  <div className="relative">
                    <Phone className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#FDA4BA]" />
                    <input
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="+234 803 000 0000"
                      className="input-rose py-2.5 pl-9 text-xs sm:text-sm"
                    />
                  </div>
                </div>
              </div>

              <div className="mt-2.5">
                <label className="mb-1 block text-[11px] font-medium text-[#FFD4E0]">
                  Optional Note for {profile.nickname}
                </label>
                <input
                  type="text"
                  maxLength={250}
                  value={specialNotes}
                  onChange={(e) => setSpecialNotes(e.target.value)}
                  placeholder="Dress code, reception instructions, or polite note (optional)"
                  className="input-rose py-2 text-xs sm:text-sm"
                />
              </div>
            </div>

            {/* Step 4: 3 Open Payment Options */}
            <div className="rounded-2xl border border-white/12 bg-black/25 p-3.5">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-white">
                <CreditCard className="h-3.5 w-3.5 text-[#F43F6E]" />
                <span>4. Choose How You Want to Pay ({durationSummary})</span>
              </p>

              <div className="mt-2.5 space-y-2">
                {options.map((opt) => {
                  const active = opt.paymentOption === paymentOption;
                  return (
                    <button
                      key={opt.paymentOption}
                      type="button"
                      onClick={() => setPaymentOption(opt.paymentOption)}
                      className={`flex w-full items-start justify-between gap-3 rounded-2xl border p-3 text-left transition ${
                        active
                          ? 'border-[#FF85A2] bg-gradient-to-r from-[#8C0E31]/65 to-[#4D071B]/75 shadow-[0_8px_22px_rgba(225,29,72,0.28)]'
                          : 'border-white/14 bg-white/[0.03] hover:border-white/30'
                      }`}
                    >
                      <div className="flex min-w-0 items-start gap-2.5">
                        <span
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                            active
                              ? 'border-white bg-[#F43F6E] text-white'
                              : 'border-white/30 bg-black/30 text-transparent'
                          }`}
                        >
                          <Check className="h-3 w-3" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-semibold text-white sm:text-sm">
                              {opt.label}
                            </span>
                            {opt.surchargePercent === 0 ? (
                              <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                                Best Rate • 0% Extra
                              </span>
                            ) : (
                              <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                                +{opt.surchargePercent}% Surcharge
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] leading-snug text-[#FFD4E0]/80">
                            {opt.description}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <span className="text-sm font-bold tabular-nums text-white sm:text-base">
                          ₦{opt.totalAmountNgn.toLocaleString()}
                        </span>
                        {opt.surchargeNgn > 0 && (
                          <p className="text-[10px] text-amber-200/85">
                            +₦{opt.surchargeNgn.toLocaleString()}
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-2xl border border-rose-400/35 bg-rose-950/60 p-3 text-xs text-rose-100">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
                <span>{error}</span>
              </div>
            )}

            {/* Action Submit Button */}
            <div className="pt-1">
              <button
                type="submit"
                disabled={submitting}
                className="btn-burgundy w-full py-3.5 text-sm shadow-xl"
              >
                <Lock className="h-4 w-4 shrink-0" />
                <span>
                  {submitting
                    ? 'Processing Booking...'
                    : paymentOption === 'pay_now'
                      ? `Pay ₦${selectedPricing.totalAmountNgn.toLocaleString()} (${durationSummary}) & Book`
                      : `Confirm ${durationSummary} (₦${selectedPricing.totalAmountNgn.toLocaleString()})`}
                </span>
              </button>
              <p className="mt-2 text-center text-[11px] text-[#FFD4E0]/75">
                After booking, you will receive a private 6-digit Satisfaction Code — only share it
                with {profile.nickname} once you have met and are satisfied.
              </p>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
}
