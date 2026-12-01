import type { Metadata } from 'next';
import Link from 'next/link';
import {
  BadgeCheck,
  Globe,
  KeyRound,
  Lock,
  MapPin,
  ShieldCheck,
  UserCheck,
} from '@/components/PremiumIcons';

export const metadata: Metadata = {
  title: 'About MY ROSE & Community Standards',
  description:
    'Learn how MY ROSE facilitates verified social networking, cultural dining, event hosting, and safe, respectful introductions across Akwa Ibom State and Nigeria.',
};

export default function AboutAndGuidelinesPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 pb-24 pt-10 sm:px-6 sm:pb-16 sm:pt-14">
      <article className="card-rose p-6 sm:p-10">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FF85A2]/35 bg-[#E11D48]/20 px-3.5 py-1 text-xs font-semibold text-[#FDA4BA]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#F43F6E]" />
          Editorial Overview &amp; Community Standards
        </span>

        <h1 className="mt-4 text-2xl font-bold text-white sm:text-4xl">
          About MY ROSE — Verified Social Networking &amp; Hospitality Etiquette in Akwa Ibom
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#FFE4EC]/85 sm:text-base">
          MY ROSE is a moderated social discovery, dining etiquette, and cultural event networking
          platform headquartered in Uyo, Akwa Ibom State, Nigeria. Our mission is to connect
          verified adults (18+) who appreciate respectful conversation, curated lounges, art
          exhibitions, culinary experiences, and safe social outings across Uyo, Eket, Ikot Ekpene,
          Oron, Abak, and major Nigerian cities.
        </p>

        {/* Core Pillars */}
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-white/14 bg-black/30 p-5">
            <UserCheck className="h-5 w-5 text-[#F43F6E]" />
            <h2 className="mt-2.5 text-base font-bold text-white">
              1. Identity-Verified Community
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#FFD4E0]/85">
              Every member profile undergoes manual administrative screening, age verification
              (strictly 18+), and photograph moderation prior to approval. Confidential identity
              records are stored in an encrypted administrative vault and never displayed publicly.
            </p>
          </div>

          <div className="rounded-2xl border border-white/14 bg-black/30 p-5">
            <KeyRound className="h-5 w-5 text-[#F43F6E]" />
            <h2 className="mt-2.5 text-base font-bold text-white">
              2. 6-Digit Meet-Up Satisfaction Code
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#FFD4E0]/85">
              Every confirmed social booking generates a private 6-digit Customer Satisfaction Code
              visible only to the customer. A meet-up is recorded as successful only when the
              satisfied customer voluntarily shares that code with the host to verify on the
              platform.
            </p>
          </div>

          <div className="rounded-2xl border border-white/14 bg-black/30 p-5">
            <MapPin className="h-5 w-5 text-[#F43F6E]" />
            <h2 className="mt-2.5 text-base font-bold text-white">
              3. Public Venue Etiquette in Akwa Ibom
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#FFD4E0]/85">
              We encourage members to arrange initial social introductions at reputable hotels,
              restaurants, galleries, and cultural venues in Uyo, Ewet Housing Estate, Shelter
              Afrique, Eket, and Ikot Ekpene, respecting personal boundaries at all times.
            </p>
          </div>

          <div className="rounded-2xl border border-white/14 bg-black/30 p-5">
            <Lock className="h-5 w-5 text-[#F43F6E]" />
            <h2 className="mt-2.5 text-base font-bold text-white">
              4. Strict Zero-Tolerance Content Policy
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#FFD4E0]/85">
              MY ROSE strictly prohibits nudity, sexually explicit imagery, adult/pornographic
              material, solicitation or compensated sexual services, harassment, hate speech,
              impersonation, or illegal activity of any kind.
            </p>
          </div>
        </div>

        {/* Detailed Editorial Sections for Transparency & Publisher Compliance */}
        <div className="mt-8 space-y-6 border-t border-white/12 pt-6 text-sm leading-relaxed text-[#FFE4EC]/88">
          <section>
            <h2 className="flex items-center gap-2 text-lg font-bold text-white sm:text-xl">
              <BadgeCheck className="h-5 w-5 text-[#F43F6E]" />
              Editorial &amp; Publisher Content Standards
            </h2>
            <p className="mt-2">
              To maintain a safe, family-safe public web presence and comply with international
              digital publishing and advertising policies (including Google Publisher &amp; AdSense
              Program Policies and the Nigeria Data Protection Act), MY ROSE enforces the following
              non-negotiable standards:
            </p>
            <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-xs sm:text-sm">
              <li>
                <strong>Strictly Social &amp; Cultural Focus:</strong> All introductions, event
                bookings, and time reservations represent social time, dining etiquette, event
                attendance, and respectful conversation between consenting adults.
              </li>
              <li>
                <strong>No Adult or Sexually Explicit Content:</strong> Profile photographs and
                biographies are manually reviewed to ensure tasteful attire and respectful language.
                Nudity, sexually suggestive poses, or explicit descriptions are rejected
                immediately.
              </li>
              <li>
                <strong>Advertising &amp; Screen Separation:</strong> Any third-party informational
                or display advertisements appear solely on public editorial pages and never on
                private authentication, checkout, or gated member screens.
              </li>
              <li>
                <strong>Anti-Harassment &amp; Rapid Takedown:</strong> Any report submitted via our{' '}
                <Link href="/safety" className="font-semibold text-[#FDA4BA] underline">
                  Report &amp; Safety Centre
                </Link>{' '}
                is reviewed promptly by our moderation desk.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="flex items-center gap-2 text-lg font-bold text-white sm:text-xl">
              <Globe className="h-5 w-5 text-[#F43F6E]" />
              Guide to Respectful Social Introductions in Uyo &amp; Akwa Ibom
            </h2>
            <p className="mt-2">
              Akwa Ibom State is renowned across Nigeria for warm hospitality, culinary heritage,
              and vibrant social lounges. Whether attending an evening dinner in Ewet Housing
              Estate, an art showcase in Uyo, or a weekend coastal retreat near Ibeno and Eket,
              successful social connections rely on punctuality, clear communication, mutual
              consent, and courtesy.
            </p>
            <p className="mt-2">
              Before confirming any social reservation on MY ROSE, review the host&apos;s live
              availability status, specify a clear and reputable meeting venue, and keep your
              6-digit Satisfaction Code confidential until you have met in person and are pleased
              with your experience.
            </p>
          </section>
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-white/12 pt-6 text-xs">
          <Link href="/privacy" className="btn-outline-rose px-4 py-2">
            Privacy &amp; Cookie Policy
          </Link>
          <Link href="/terms" className="btn-outline-rose px-4 py-2">
            Terms &amp; Conditions
          </Link>
          <Link href="/safety" className="btn-outline-rose px-4 py-2">
            Safety &amp; Moderation
          </Link>
          <Link href="/contact" className="btn-burgundy px-4 py-2">
            Contact Support Desk
          </Link>
        </div>
      </article>
    </div>
  );
}
