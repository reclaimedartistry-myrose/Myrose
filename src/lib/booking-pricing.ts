import type { BookingDurationType, RoseAvailabilityStatus } from '@/lib/types';

export type BookingPaymentOption =
  | 'pay_now'
  | 'pay_on_arrival'
  | 'pay_before_departure';

export const SHORT_TIME_MIN_NGN = 20_000;
export const SHORT_TIME_MAX_NGN = 40_000;
export const SHORT_TIME_DEFAULT_NGN = 30_000;

export const OVERNIGHT_MIN_NGN = 50_000;
export const OVERNIGHT_MAX_NGN = 300_000;
export const OVERNIGHT_DEFAULT_NGN = 80_000;

export const MIN_BOOKING_DAYS = 1;
export const MAX_BOOKING_DAYS = 30;

export function clampShortTimePrice(raw: unknown): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return SHORT_TIME_DEFAULT_NGN;
  return Math.min(SHORT_TIME_MAX_NGN, Math.max(SHORT_TIME_MIN_NGN, Math.round(n)));
}

export function clampOvernightPrice(raw: unknown): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return OVERNIGHT_DEFAULT_NGN;
  return Math.min(OVERNIGHT_MAX_NGN, Math.max(OVERNIGHT_MIN_NGN, Math.round(n)));
}

export function clampBookingDays(raw: unknown): number {
  const n = Math.round(Number(raw));
  if (!Number.isFinite(n) || n < MIN_BOOKING_DAYS) return MIN_BOOKING_DAYS;
  return Math.min(MAX_BOOKING_DAYS, n);
}

export function formatBookingDurationType(
  type?: BookingDurationType | string | null,
  bookingDays?: number | null
): string {
  const baseLabel = type === 'overnight' ? 'Overnight' : 'Short Time';
  if (bookingDays === undefined || bookingDays === null) {
    return baseLabel;
  }
  const days = clampBookingDays(bookingDays);
  return `${baseLabel} • ${days} ${days === 1 ? 'Day' : 'Days'}`;
}

export interface LiveRoseAvailabilityInfo {
  isAvailable: boolean;
  status: RoseAvailabilityStatus;
  remainingHours: number;
  remainingMinutesTotal: number;
  bookedHours: number | null;
  bookedAt: string | null;
  bookedUntil: string | null;
  /** Exact user-facing label, e.g. "Available" or "Not Available (Will be available in 2 hours)" */
  statusLabel: string;
  /** Compact mobile label for tight list rows */
  compactLabel: string;
}

export function getLiveRoseAvailability(
  input: {
    availabilityStatus?: string | null;
    bookedHours?: number | null;
    bookedAt?: string | null;
    bookedUntil?: string | null;
  },
  nowMs: number = Date.now()
): LiveRoseAvailabilityInfo {
  const bookedUntilIso = input.bookedUntil || null;
  const untilMs = bookedUntilIso ? new Date(bookedUntilIso).getTime() : NaN;
  const isActivelyBooked =
    input.availabilityStatus === 'booked' &&
    Number.isFinite(untilMs) &&
    untilMs > nowMs;

  if (!isActivelyBooked) {
    return {
      isAvailable: true,
      status: 'available',
      remainingHours: 0,
      remainingMinutesTotal: 0,
      bookedHours: null,
      bookedAt: null,
      bookedUntil: null,
      statusLabel: 'Available',
      compactLabel: 'Available',
    };
  }

  const remainingMs = Math.max(0, untilMs - nowMs);
  const remainingMinutesTotal = Math.max(1, Math.ceil(remainingMs / 60_000));
  const remainingHours = Math.max(1, Math.ceil(remainingMs / 3_600_000));
  const hourWord = remainingHours === 1 ? 'hour' : 'hours';

  return {
    isAvailable: false,
    status: 'booked',
    remainingHours,
    remainingMinutesTotal,
    bookedHours: input.bookedHours ? Number(input.bookedHours) : remainingHours,
    bookedAt: input.bookedAt || null,
    bookedUntil: bookedUntilIso,
    statusLabel: `Not Available (Will be available in ${remainingHours} ${hourWord})`,
    compactLabel: `Not Available (${remainingHours}${remainingHours === 1 ? 'hr' : 'hrs'})`,
  };
}

export interface BookingPriceBreakdown {
  paymentOption: BookingPaymentOption;
  label: string;
  shortBadge: string;
  description: string;
  basePriceNgn: number;
  surchargePercent: 0 | 10 | 15;
  surchargeNgn: number;
  totalAmountNgn: number;
  companyCommissionPercent: 10;
  companyCommissionNgn: number;
  roseEarningsNgn: number;
}

/**
 * Computes exact booking amounts & 10% company split:
 * - pay_now (Paystack on site): exact price inputted by the Rose (0% markup), auto 10% company split
 * - pay_on_arrival: 10% higher than original Rose price
 * - pay_before_departure: 15% higher than original Rose price
 */
export function computeBookingPricing(
  rawBasePriceNgn: number,
  paymentOption: BookingPaymentOption
): BookingPriceBreakdown {
  const basePriceNgn = Math.max(1000, Math.round(Number(rawBasePriceNgn) || SHORT_TIME_DEFAULT_NGN));

  const surchargePercent: 0 | 10 | 15 =
    paymentOption === 'pay_on_arrival'
      ? 10
      : paymentOption === 'pay_before_departure'
        ? 15
        : 0;

  const surchargeNgn = Math.round((basePriceNgn * surchargePercent) / 100);
  const totalAmountNgn = basePriceNgn + surchargeNgn;

  // 10% of the booking money belongs to the company; remainder belongs to the Rose
  const companyCommissionNgn = Math.round(totalAmountNgn * 0.1);
  const roseEarningsNgn = totalAmountNgn - companyCommissionNgn;

  const label =
    paymentOption === 'pay_now'
      ? 'Pay Now on Site (Paystack)'
      : paymentOption === 'pay_on_arrival'
        ? 'Payment on Arrival (+10%)'
        : 'Payment Before Departure (+15%)';

  const shortBadge =
    paymentOption === 'pay_now'
      ? 'Exact Price • Auto 10% Split'
      : paymentOption === 'pay_on_arrival'
        ? '+10% on Arrival'
        : '+15% Before Departure';

  const description =
    paymentOption === 'pay_now'
      ? "Pay the exact amount inputted by the Rose securely via Paystack (automatic 10% company split)."
      : paymentOption === 'pay_on_arrival'
        ? "Pay 10% higher than the Rose's listed rate immediately when she arrives."
        : "Pay 15% higher than the Rose's listed rate before departure.";

  return {
    paymentOption,
    label,
    shortBadge,
    description,
    basePriceNgn,
    surchargePercent,
    surchargeNgn,
    totalAmountNgn,
    companyCommissionPercent: 10,
    companyCommissionNgn,
    roseEarningsNgn,
  };
}

export function getAllBookingOptionBreakdowns(basePriceNgn: number): BookingPriceBreakdown[] {
  return [
    computeBookingPricing(basePriceNgn, 'pay_now'),
    computeBookingPricing(basePriceNgn, 'pay_on_arrival'),
    computeBookingPricing(basePriceNgn, 'pay_before_departure'),
  ];
}
