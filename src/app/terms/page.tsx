import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Terms and Conditions',
  description:
    'MY ROSE Terms and Conditions, 18+ eligibility, community conduct rules, Google Publisher policy compliance, and 6-digit Meet-Up Satisfaction Code terms.',
};

export default function TermsAndConditionsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 pb-24 pt-10 sm:px-6 sm:pb-14 sm:pt-12">
      <div className="card-rose p-6 sm:p-10">
        <span className="text-xs font-semibold uppercase tracking-widest text-[#FDA4BA]">
          Platform Agreement • Verified 18+ Community
        </span>
        <h1 className="mt-2 text-2xl font-bold text-white sm:text-4xl">
          Terms and Conditions
        </h1>
        <p className="mt-2 text-xs text-[#FFD4E0]/75">Effective Date: November 2026</p>

        <div className="mt-6 space-y-6 text-sm leading-relaxed text-[#FFE4EC]/88">
          <section>
            <h2 className="text-xl font-bold text-white sm:text-2xl">
              1. Adult Eligibility (18+ Only)
            </h2>
            <p className="mt-2">
              By accessing or registering on MY ROSE, you represent and warrant that you are at
              least 18 years of age and have the legal capacity to enter into binding agreements.
              Any account suspected of belonging to a minor is immediately and permanently
              terminated.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-white sm:text-2xl">
              2. Nature of Platform &amp; Strict Prohibited Content Policy
            </h2>
            <p className="mt-2">
              MY ROSE is a verified social networking, cultural dining, event etiquette, and
              lifestyle introduction platform. In strict compliance with Nigerian law and Google
              Publisher &amp; AdSense Program Policies, the following are strictly prohibited across
              all profiles, media uploads, messages, and bookings:
            </p>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>
                Nudity, pornography, sexually explicit photographs/videos, or sexually suggestive
                profile text.
              </li>
              <li>
                Prostitution, escorting, compensated sexual services, solicitation, human
                trafficking, coercion, or non-consensual conduct of any kind.
              </li>
              <li>
                Harassment, hate speech, threats, blackmail, defamation, impersonation, illegal
                substances, or fraudulent activity.
              </li>
              <li>
                Automated scraping, unauthorized screenshot/screen-recording capture, or generating
                artificial/invalid impressions or clicks on any third-party advertisement.
              </li>
            </ul>
            <p className="mt-2">
              Any time or multi-day social reservation made through MY ROSE covers social time,
              event attendance, and cultural hospitality only, and never implies or obligates any
              intimate or unlawful act.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-white sm:text-2xl">
              3. Daily Discovery Pass &amp; Social Booking Rules
            </h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>
                Customer discovery access operates on a 24-hour pass settled in Nigerian Naira (₦)
                via Paystack. Passes activate upon server-side verification and never auto-renew
                without your explicit initiation.
              </li>
              <li>
                Customers may select their preferred session duration, number of days, meeting
                venue, and payment option from the rates published on an approved profile.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-white sm:text-2xl">
              4. 6-Digit Meet-Up &amp; Customer Satisfaction Verification Code
            </h2>
            <p className="mt-2">
              Every confirmed booking issues a confidential 6-digit Satisfaction Code exclusively to
              the customer. Customers must keep this code private until they have met with the
              booked member in person and are satisfied with the social meet-up. Once shared by the
              customer and entered by the member on her dashboard, the booking is verified and
              recorded as a completed, satisfactory meet-up.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-white sm:text-2xl">
              5. Member Curation, Privacy &amp; Reporting
            </h2>
            <p className="mt-2">
              Member profiles require administrative review and approval prior to publication.
              Administrators reserve full discretion to request corrections, reject, or suspend any
              account that breaches community standards. Report any safety or policy concern
              immediately via our{' '}
              <Link href="/safety" className="font-semibold text-[#FDA4BA] underline">
                Report &amp; Safety Centre
              </Link>
              .
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
