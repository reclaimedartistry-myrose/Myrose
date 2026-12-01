import { redirect } from 'next/navigation';
import { CalendarClock, Coins, Mail, MapPin, Phone } from '@/components/PremiumIcons';
import { getAuthContext } from '@/lib/auth';
import { listAllBookingsForAdmin } from '@/lib/db';
import { AdminNav } from '@/components/AdminNav';

export default async function AdminBookingsPage() {
  const ctx = await getAuthContext();
  if (!ctx.user || !ctx.isAdmin) {
    redirect('/login?next=/admin/bookings');
  }

  const bookings = listAllBookingsForAdmin();
  const totalGrossNgn = bookings.reduce((sum, b) => sum + b.totalAmountNgn, 0);
  const totalCompany10Ngn = bookings.reduce(
    (sum, b) => sum + (b.companyCommissionNgn ?? 0),
    0
  );
  const paidOnlineCount = bookings.filter((b) => b.paymentStatus === 'paid_online').length;

  return (
    <div className="mx-auto max-w-6xl px-3.5 py-6 sm:px-6 sm:py-10">
      <div className="mb-4">
        <span className="text-xs font-semibold uppercase tracking-widest text-[#FDA4BA]">
          Super-Admin Console
        </span>
        <h1 className="mt-1 text-2xl font-bold text-white sm:text-3xl">
          Rose Bookings &amp; 10% Company Commission Ledger
        </h1>
      </div>

      <AdminNav />

      {/* Top Metrics */}
      <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <div className="card-rose p-4 sm:p-5">
          <p className="text-xs text-[#FFD4E0]/80">Total Rose Bookings</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-white">{bookings.length}</p>
          <p className="mt-1 text-[11px] text-emerald-300">
            {paidOnlineCount} settled online via Paystack
          </p>
        </div>

        <div className="card-rose p-4 sm:p-5">
          <p className="text-xs text-[#FFD4E0]/80">Gross Booking Volume</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-white">
            ₦{totalGrossNgn.toLocaleString()}
          </p>
        </div>

        <div className="velvet-stage rounded-2xl p-4 sm:p-5">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-[#FDA4BA]">
            <Coins className="h-3.5 w-3.5 text-[#F43F6E]" />
            MY ROSE 10% Company Share
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-white">
            ₦{totalCompany10Ngn.toLocaleString()}
          </p>
        </div>
      </div>

      {/* Bookings List */}
      <div className="mt-6 space-y-3.5">
        {bookings.length === 0 ? (
          <div className="card-rose p-8 text-center text-xs text-[#FFD4E0]/80">
            No customer Rose bookings recorded yet.
          </div>
        ) : (
          bookings.map((b) => (
            <div key={b.id} className="card-rose p-4 text-xs sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/12 pb-3">
                <div>
                  <span className="font-mono text-[11px] font-semibold text-[#FDA4BA]">
                    {b.bookingCode}
                  </span>
                  <h2 className="text-sm font-bold text-white sm:text-base">
                    Customer: {b.customerName} → Rose: {b.roseNickname}
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full border border-[#FF85A2]/45 bg-[#E11D48]/25 px-2.5 py-0.5 font-semibold text-[#FFD4E0]">
                    {b.bookingType === 'overnight'
                      ? `Overnight • ${b.bookingDays || 1} ${(b.bookingDays || 1) === 1 ? 'Day' : 'Days'}`
                      : 'Short Time'}
                  </span>
                  <span className="rounded-full border border-white/20 bg-black/30 px-2.5 py-0.5 font-semibold text-white">
                    Total: ₦{b.totalAmountNgn.toLocaleString()}
                  </span>
                  <span className="rounded-full border border-emerald-400/35 bg-emerald-950/60 px-2.5 py-0.5 font-semibold text-emerald-300">
                    Company Share: ₦{(b.companyCommissionNgn ?? 0).toLocaleString()}
                  </span>
                  {b.customerSatisfied || b.bookingStatus === 'completed' ? (
                    <span className="rounded-full border border-emerald-300/45 bg-emerald-500/20 px-2.5 py-0.5 font-semibold text-emerald-200">
                      Meet-Up &amp; Satisfaction Verified
                    </span>
                  ) : (
                    <span className="rounded-full border border-white/20 bg-white/5 px-2.5 py-0.5 font-mono text-[11px] text-[#FFD4E0]">
                      Code: {b.meetupVerificationCode || '—'} (Awaiting Meet-Up)
                    </span>
                  )}
                  <span className="rounded-full border border-amber-400/35 bg-amber-950/50 px-2.5 py-0.5 font-semibold text-amber-200">
                    {b.paymentStatus}
                  </span>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <p className="font-semibold text-[#FDA4BA]">Meeting Location</p>
                  <p className="mt-0.5 flex items-start gap-1.5 text-white">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F43F6E]" />
                    <span>
                      {b.meetingLocationDetails} ({b.meetingCity})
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
                  <p className="font-semibold text-[#FDA4BA]">Customer Contact</p>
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
            </div>
          ))
        )}
      </div>
    </div>
  );
}
