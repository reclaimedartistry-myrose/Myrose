import Link from 'next/link';
import { redirect } from 'next/navigation';
import { BadgeCheck, Camera, Edit3, Eye, Lock, MapPin } from 'lucide-react';
import { getAuthContext } from '@/lib/auth';
import { getDb } from '@/lib/db';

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
    .prepare(`SELECT * FROM member_photos WHERE user_id = ? ORDER BY is_primary DESC, display_order ASC`)
    .all(ctx.user.id) as Array<Record<string, unknown>>;

  const status = String(appRow?.status || profile?.status || 'draft');

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-widest text-burgundy-700">
            Female Member Hub
          </span>
          <h1 className="mt-1 font-serif text-3xl font-bold text-charcoal sm:text-4xl">
            Welcome, {String(profile?.nickname || ctx.user.fullName)}
          </h1>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link href="/member/status" className="btn-outline-rose text-xs">
            <Eye className="h-3.5 w-3.5" />
            Application Status
          </Link>
          <Link href="/member/application" className="btn-burgundy text-xs">
            <Edit3 className="h-3.5 w-3.5" />
            Edit Application / Profile
          </Link>
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        {/* Public Card Preview */}
        <div className="lg:col-span-5">
          <div className="card-rose overflow-hidden">
            <div className="border-b border-white/14 bg-warmwhite-subtle px-5 py-3 text-xs font-semibold text-charcoal-secondary">
              Public Discovery Card Preview
            </div>
            <div className="aspect-[4/5] w-full bg-warmwhite-subtle">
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
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-2xl font-bold text-charcoal">
                  {String(profile?.nickname || 'Your Nickname')}, {Number(profile?.age || 18)}
                </h2>
                {status === 'approved' && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-burgundy-50 px-2.5 py-0.5 text-xs font-semibold text-burgundy-700">
                    <BadgeCheck className="h-3.5 w-3.5" />
                    Live
                  </span>
                )}
              </div>
              <p className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-burgundy-700">
                <MapPin className="h-3.5 w-3.5" />
                {String(profile?.general_location || 'Uyo, Akwa Ibom')}
              </p>
              <p className="mt-3 text-sm text-charcoal-secondary">
                {String(
                  profile?.short_bio ||
                    'Complete Section C of your application to add your public introduction.'
                )}
              </p>
            </div>
          </div>
        </div>

        {/* Status, Photo Approvals & Privacy Assurance */}
        <div className="space-y-6 lg:col-span-7">
          <div className="card-rose p-6">
            <span className="text-xs font-semibold uppercase tracking-wider text-burgundy-700">
              Publication Status
            </span>
            <h3 className="mt-1 font-serif text-2xl font-bold capitalize text-charcoal">
              {status.replace('_', ' ')}
            </h3>
            <p className="mt-2 text-sm text-charcoal-secondary">
              {status === 'approved'
                ? 'Your profile is approved and visible exclusively to adult customers with an active 24-hour membership.'
                : 'Only administrator-approved profiles are published to paying customers.'}
            </p>
          </div>

          <div className="card-rose p-6">
            <h3 className="font-serif text-xl font-bold text-charcoal">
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
                    <div className="bg-warmwhite-subtle px-2 py-1 text-center text-[10px] font-semibold uppercase text-charcoal-secondary">
                      {String(p.approval_status)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-white/14 bg-[#22060F]/85 p-5 text-xs leading-relaxed text-charcoal-secondary">
            <div className="flex items-center gap-2 font-semibold text-charcoal">
              <Lock className="h-4 w-4 text-burgundy-700" />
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
