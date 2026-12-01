import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  ArrowLeft,
  CalendarClock,
  CreditCard,
  Mail,
  MapPin,
  Phone,
  Sparkles,
} from '@/components/PremiumIcons';
import { getAuthContext } from '@/lib/auth';
import { listBookingsForCustomer } from '@/lib/db';
import { PrivacyCaptureShield } from '@/components/PrivacyCaptureShield';
import { CustomerSatisfactionCodeCard } from '@/components/CustomerSatisfactionCodeCard';

export default async function CustomerBookingsPage() {
  const ctx = await getAuthContext();
  if (!ctx.user) {
    redirect('/login?next=/account/bookings');
  }

  const bookings = listBookingsForCustomer(ctx.user.id);

  return (
    <PrivacyCaptureShield viewerEmail={ctx.user.email} viewerId={ctx.user.id}>
      <div className="mx-auto max-w-4xl px-3.5 pb-24 pt-6 sm:px-6 sm:pb-12 sm:pt-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/discover"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FDA4BA] hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Approved Roses
          </Link>
          <h1 className="mt-1.5 text-2xl font-bold text-white sm:text-3xl">
            My Rose Bookings ({bookings.length})
          </h1>
        </div>

        <Link href="/discover" className="btn-burgundy text-xs">
          <Sparkles className="h-3.5 w-3.5 shrink-0" />
          <span>Book Another Rose</span>
        </Link>
      </div>

      {bookings.length === 0 ? (
        <div className="velvet-stage mt-6 rounded-3xl p-8 text-center">
          <p className="text-base font-semibold text-white">No Bookings Yet</p>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[#FFD4E0]/80">
            Browse verified MY ROSE profiles and tap <strong>Book</strong> on any Rose to share
            your meeting location, contact details, and preferred payment option.
          </p>
          <Link href="/discover" className="btn-burgundy mt-5">
            Explore Approved Roses
          </Link>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {bookings.map((b) => (
            <div key={b.id} className="card-rose p-4 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/12 pb-3.5">
                <div className="flex min-w-0 items-center gap-3">
                  {b.rosePhotoUrl ? (
                    <img
                      src={b.rosePhotoUrl}
                      alt={b.roseNickname}
                      className="h-12 w-12 shrink-0 rounded-full object-cover ring-2 ring-[#FF85A2]/40"
                    />
                  ) : null}
                  <div className="min-w-0">
                    <span className="font-mono text-[11px] font-semibold text-[#FDA4BA]">
                      {b.bookingCode}
                    </span>
                    <h2 className="truncate text-base font-bold text-white sm:text-lg">
                      {b.roseNickname}
                    </h2>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-[#FF85A2]/45 bg-[#E11D48]/25 px-2.5 py-1 text-[11px] font-semibold text-[#FFD4E0]">
                    {b.bookingType === 'overnight'
                      ? `Overnight • ${b.bookingDays || 1} ${(b.bookingDays || 1) === 1 ? 'Day' : 'Days'}`
                      : 'Short Time'}
                  </span>
                  <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-bold tabular-nums text-white">
                    ₦{b.totalAmountNgn.toLocaleString()}
                  </span>
                  <span
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                      b.paymentStatus === 'paid_online'
                        ? 'border border-emerald-400/35 bg-emerald-950/70 text-emerald-300'
                        : 'border border-amber-400/35 bg-amber-950/60 text-amber-200'
                    }`}
                  >
                    {b.paymentStatus === 'paid_online'
                      ? 'Paid Online (Paystack)'
                      : b.paymentStatus === 'due_on_arrival'
                        ? 'Pay on Arrival (+10%)'
                        : b.paymentStatus === 'due_before_departure'
                          ? 'Pay Before Departure (+15%)'
                          : 'Pending Payment'}
                  </span>
                </div>
              </div>

              <div className="mt-3.5 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                <div>
                  <p className="text-[11px] font-semibold text-[#FDA4BA]">Meeting Location</p>
                  <p className="mt-0.5 flex items-start gap-1.5 text-white">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F43F6E]" />
                    <span>
                      {b.meetingLocationDetails}, {b.meetingCity}
                    </span>
                  </p>
                  {b.preferredDateTime && (
                    <p className="mt-1 flex items-center gap-1.5 text-[#FFD4E0]/80">
                      <CalendarClock className="h-3.5 w-3.5 shrink-0 text-[#FDA4BA]" />
                      <span>{b.preferredDateTime}</span>
                    </p>
                  )}
                </div>

                <div>
                  <p className="text-[11px] font-semibold text-[#FDA4BA]">Contact Provided</p>
                  <p className="mt-0.5 flex items-center gap-1.5 text-white">
                    <Phone className="h-3.5 w-3.5 shrink-0 text-[#F43F6E]" />
                    <span>{b.customerPhone}</span>
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 break-all text-[#FFD4E0]/85">
                    <Mail className="h-3.5 w-3.5 shrink-0 text-[#FDA4BA]" />
                    <span>{b.customerEmail}</span>
                  </p>
                </div>
              </div>

              <CustomerSatisfactionCodeCard
                code={b.meetupVerificationCode}
                roseNickname={b.roseNickname}
                bookingStatus={b.bookingStatus}
                customerSatisfied={b.customerSatisfied}
                meetupVerifiedAt={b.meetupVerifiedAt}
              />

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5 text-[11px] text-[#FFD4E0]/70">
                <span className="inline-flex items-center gap-1">
                  <CreditCard className="h-3 w-3 text-[#FDA4BA]" />
                  Base Price: ₦{b.basePriceNgn.toLocaleString()}
                  {b.surchargeNgn > 0 ? ` (+${b.surchargePercent}% surcharge)` : ' (0% extra)'}
                </span>
                <Link
                  href={`/profiles/${b.profileId}`}
                  className="font-semibold text-[#FDA4BA] hover:text-white"
                >
                  View {b.roseNickname}&apos;s Profile →
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
      </div>
    </PrivacyCaptureShield>
  );
}
