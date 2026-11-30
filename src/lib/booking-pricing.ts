export type BookingPaymentOption =
  | 'pay_now'
  | 'pay_on_arrival'
  | 'pay_before_departure';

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
  const basePriceNgn = Math.max(1000, Math.round(Number(rawBasePriceNgn) || 50000));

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
        ? "Pay 10% higher than the Rose's original profile price immediately when she arrives."
        : "Pay 15% higher than the Rose's original profile price before departure.";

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
