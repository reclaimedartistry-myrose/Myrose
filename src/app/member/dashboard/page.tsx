import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  BadgeCheck,
  CalendarClock,
  Camera,
  Edit3,
  Eye,
  Lock,
  Mail,
  MapPin,
  Phone,
} from 'lucide-react';
import { getAuthContext } from '@/lib/auth';
import { getDb, listBookingsForMember } from '@/lib/db';
import { MemberPriceTagManager } from '@/components/MemberPriceTagManager';

export default async function MemberDashboardPage() {
  const ctx = await getAuthContext();
  if (!ctx.user) {
    redirect('/login?next=/member/dashboard');
  }
  if (ctx.user.role !== 'member') {
    redirect('/account');
  }

  const db = getDb();
  const profile = db
    .prepare(`SELECT * FROM member_profiles WHERE user_id = ? LIMIT 1`)
    .get(ctx.user.id) as Record<string, unknown> | undefined;

  const appRow = db
    .prepare(`SELECT * FROM profile_applications WHERE user_id = ? LIMIT 1`)
    .get(ctx.user.id) as Record<string, unknown> | undefined;

  const photos = db
    .prepare(
      `SELECT * FROM member_photos WHERE user_id = ? ORDER BY is_primary DESC, display_order ASC`
    )
    .all(ctx.user.id) as Array<Record<string, unknown>>;

  const bookings = listBookingsForMember(ctx.user.id);
  const status = String(appRow?.status || profile?.status || 'draft');
  const currentPriceTag = Math.max(1000, Number(profile?.price_tag_ngn || 50000));

  return (
    <div className="mx-auto max-w-5xl px-3.5 py-6 sm:px-6 sm:py-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <span className="text-xs font-semibold uppercase tracking-widest text-burgundy-700">
            Approved Rose Portal
          </span>
          <h1 className="mt-1 truncate text-2xl font-bold text-charcoal sm:text-3xl">
            Welcome, {String(profile?.nickname || ctx.user.fullName)}
          </h1>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link href="/member/status" className="btn-outline-rose text-xs">
            <Eye className="h-3.5 w-3.5 shrink-0" />
            <span>Application Status</span>
          </Link>
          <Link href="/member/application" className="btn-burgundy text-xs">
            <Edit3 className="h-3.5 w-3.5 shrink-0" />
            <span>Edit Profile</span>
          </Link>
        </div>
      </div>

      {/* Approved Rose Price Tag Input + Explicit 10% Company Commission Notice */}
      <div className="mt-6">
        <MemberPriceTagManager
          initialPriceTagNgn={currentPriceTag}
          isApproved={status === 'approved'}
        />
      </div>

      {/* Incoming Customer Bookings Section */}
      <div className="card-rose mt-6 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#FDA4BA]">
              Customer Bookings
            </span>
            <h2 className="text-lg font-bold text-white sm:text-xl">
              Your Bookings &amp; Meeting Details ({bookings.length})
            </h2>
          </div>
          <span className="rounded-full border border-white/15 bg-black/30 px-3 py-1 text-[11px] text-[#FFD4E0]">
            10% belongs to MY ROSE • 90% to you
          </span>
        </div>

        {bookings.length === 0 ? (
          <p className="mt-3 text-xs leading-relaxed text-[#E2BEC8]">
            No customer bookings yet. Once a verified customer books your profile, their meeting
            location, email, phone number, and payment status will appear here immediately.
          </p>
        ) : (
          <div className="mt-4 grid gap-3.5">
            {bookings.map((b) => (
              <div
                key={b.id}
                className="rounded-2xl border border-white/14 bg-black/30 p-4 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                  <div>
                    <span className="font-mono text-[11px] font-semibold text-[#FDA4BA]">
                      {b.bookingCode}
                    </span>
                    <h3 className="text-sm font-semibold text-white">{b.customerName}</h3>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                      Total: ₦{b.totalAmountNgn.toLocaleString()}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        b.paymentStatus === 'paid_online'
                          ? 'bg-emerald-950/70 text-emerald-300 border border-emerald-400/35'
                          : 'bg-amber-950/60 text-amber-200 border border-amber-400/35'
                      }`}
                    >
                      {b.paymentStatus === 'paid_online'
                        ? 'Paid Online (Paystack)'
                        : b.paymentStatus === 'due_on_arrival'
                          ? 'Pay on Arrival (+10%)'
                          : b.paymentStatus === 'due_before_departure'
                            ? 'Pay Before Departure (+15%)'
                            : 'Awaiting Paystack'}
                    </span>
                  </div>
                </div>

                <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                  <div>
                    <p className="text-[11px] font-semibold text-[#FDA4BA]">
                      Where to Meet Customer
                    </p>
                    <p className="mt-0.5 flex items-start gap-1.5 text-white">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F43F6E]" />
                      <span>
                        {b.meetingLocationDetails} ({b.meetingCity})
                      </span>
                    </p>
                    {b.preferredDateTime && (
                      <p className="mt-1 flex items-center gap-1.5 text-[#FFD4E0]/85">
                        <CalendarClock className="h-3.5 w-3.5 shrink-0 text-[#FDA4BA]" />
                        <span>{b.preferredDateTime}</span>
                      </p>
                    )}
                  </div>

                  <div>
                    <p className="text-[11px] font-semibold text-[#FDA4BA]">
                      Customer Contact Details
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-white">
                      <Phone className="h-3.5 w-3.5 shrink-0 text-[#F43F6E]" />
                      <a href={`tel:${b.customerPhone}`} className="underline">
                        {b.customerPhone}
                      </a>
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 break-all text-[#FFD4E0]/90">
                      <Mail className="h-3.5 w-3.5 shrink-0 text-[#FDA4BA]" />
                      <a href={`mailto:${b.customerEmail}`} className="underline">
                        {b.customerEmail}
                      </a>
                    </p>
                  </div>
                </div>

                {b.specialNotes && (
                  <p className="mt-2.5 rounded-xl bg-white/[0.04] p-2.5 text-[#FFD4E0]/85">
                    <strong className="text-white">Note:</strong> {b.specialNotes}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5 text-[11px] text-[#FFD4E0]/80">
                  <span>
                    Company 10%: <strong className="text-white">₦{b.companyCommissionNgn.toLocaleString()}</strong>
                  </span>
                  <span>
                    Your 90% Earnings:{' '}
                    <strong className="text-emerald-300">₦{b.roseEarningsNgn.toLocaleString()}</strong>
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Public Card Preview */}
        <div className="lg:col-span-5">
          <div className="card-rose overflow-hidden">
            <div className="border-b border-white/14 bg-black/30 px-5 py-3 text-xs font-semibold text-[#FFD4E0]">
              Public Discovery Card Preview
            </div>
            <div className="aspect-[4/5] w-full bg-black/30">
              {profile?.primary_photo_url ? (
                <img
                  src={String(profile.primary_photo_url)}
                  alt={String(profile.nickname)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center p-6 text-center text-xs text-charcoal-muted">
                  <Camera className="mb-2 h-8 w-8" />
                  Upload your primary portrait in the application form
                </div>
              )}
            </div>
            <div className="p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="truncate text-xl font-bold text-white">
                  {String(profile?.nickname || 'Your Nickname')}, {Number(profile?.age || 18)}
                </h2>
                <span className="shrink-0 rounded-full border border-[#FF85A2]/40 bg-[#C81444]/35 px-3 py-0.5 text-xs font-bold text-white">
                  ₦{currentPriceTag.toLocaleString()}
                </span>
              </div>
              <div className="mt-1.5 flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1 font-medium text-[#FDA4BA]">
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  {String(profile?.general_location || 'Uyo, Akwa Ibom')}
                </span>
                {status === 'approved' && (
                  <span className="inline-flex items-center gap-1 text-emerald-300">
                    <BadgeCheck className="h-3.5 w-3.5" />
                    Approved
                  </span>
                )}
              </div>
              <p className="mt-3 text-xs leading-relaxed text-[#E2BEC8]">
                {String(
                  profile?.short_bio ||
                    'Complete Section C of your application to add your public introduction.'
                )}
              </p>
            </div>
          </div>
        </div>

        {/* Status, Photo Approvals & Privacy Assurance */}
        <div className="space-y-5 lg:col-span-7">
          <div className="card-rose p-5 sm:p-6">
            <span className="text-xs font-semibold uppercase tracking-wider text-burgundy-700">
              Publication Status
            </span>
            <h3 className="mt-1 text-xl font-bold capitalize text-charcoal sm:text-2xl">
              {status.replace('_', ' ')}
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-charcoal-secondary sm:text-sm">
              {status === 'approved'
                ? 'Your profile and price tag are live and bookable by verified adult customers who have unlocked a ₦3,000 24-hour pass.'
                : 'Only administrator-approved profiles are published to paying customers.'}
            </p>
          </div>

          <div className="card-rose p-5 sm:p-6">
            <h3 className="text-lg font-bold text-charcoal sm:text-xl">
              Uploaded Photographs ({photos.length})
            </h3>
            {photos.length === 0 ? (
              <p className="mt-2 text-xs text-charcoal-secondary">
                No photographs uploaded yet. Visit your application form to upload portraits.
              </p>
            ) : (
              <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-4">
                {photos.map((p) => (
                  <div
                    key={String(p.id)}
                    className="overflow-hidden rounded-xl border border-white/14"
                  >
                    <img
                      src={String(p.photo_url)}
                      alt=""
                      className="aspect-square w-full object-cover"
                    />
                    <div className="bg-black/40 px-2 py-1 text-center text-[10px] font-semibold uppercase text-[#FFD4E0]">
                      {String(p.approval_status)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-white/14 bg-[#22060F]/85 p-5 text-xs leading-relaxed text-charcoal-secondary">
            <div className="flex items-center gap-2 font-semibold text-charcoal">
              <Lock className="h-4 w-4 shrink-0 text-burgundy-700" />
              Strict Residential &amp; Identity Protection
            </div>
            <p className="mt-1.5">
              Your legal surname, residential address, private telephone number, emergency contact,
              and identity verification document are isolated in our restricted administrative vault
              and are never exposed to customers.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
