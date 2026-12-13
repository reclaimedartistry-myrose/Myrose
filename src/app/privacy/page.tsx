import type { Metadata } from 'next';
import Link from 'next/link';
import { ShieldCheck } from '@/components/PremiumIcons';

export const metadata: Metadata = {
  title: 'Privacy & Cookie Policy',
  description:
    'MY ROSE Privacy Policy, Nigeria Data Protection Act (NDPA) compliance, and Google AdSense third-party cookie & advertising disclosures.',
};

export default function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 pb-24 pt-10 sm:px-6 sm:pb-14 sm:pt-12">
      <div className="card-rose p-6 sm:p-10">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-[#FF85A2]/35 bg-[#E11D48]/20 px-3 py-1 text-xs font-semibold text-[#FDA4BA]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#F43F6E]" />
          NDPA &amp; Google Publisher Privacy Aligned
        </div>

        <h1 className="mt-4 text-2xl font-bold text-white sm:text-4xl">
          Privacy &amp; Cookie Policy
        </h1>
        <p className="mt-2 text-xs text-[#FFD4E0]/75">Last updated: November 2026</p>

        <div className="mt-6 space-y-6 text-sm leading-relaxed text-[#FFE4EC]/88">
          <section>
            <h2 className="text-xl font-bold text-white sm:text-2xl">
              1. Commitment to Member &amp; Visitor Privacy
            </h2>
            <p className="mt-2">
              MY ROSE operates a verified 18+ social networking, cultural dining, and lifestyle
              discovery platform serving Akwa Ibom State and Nigeria. Protecting the dignity,
              identity, and personal data of our members, customers, and public visitors is
              foundational to our platform architecture and aligns with the Nigeria Data Protection
              Act (NDPA) and international privacy standards.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-white sm:text-2xl">
              2. Strict Separation of Public vs. Confidential Records
            </h2>
            <p className="mt-2">
              Member applications strictly separate public profile content from confidential
              verification records:
            </p>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>
                <strong>Public Profile Information:</strong> Only an approved member&apos;s chosen
                display nickname, age, general town/LGA, biography, lifestyle interests,
                availability status, and moderated photographs are visible to verified pass holders.
              </li>
              <li>
                <strong>Restricted Administrative Vault:</strong> Legal names, residential
                addresses, private telephone numbers, emergency contacts, and government identity
                documents are stored in an isolated, access-controlled administrative database and
                are never exposed to customers or public visitors.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-white sm:text-2xl">
              3. Cookies, Third-Party Vendors &amp; Google AdSense Disclosures
            </h2>
            <p className="mt-2">
              MY ROSE uses essential first-party cookies to maintain secure authentication sessions
              and protect member privacy. On public informational pages, we may also display
              advertisements served by Google AdSense and certified third-party advertising
              partners:
            </p>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>
                Third-party vendors, including <strong>Google</strong>, use cookies (such as Google
                advertising and DoubleClick cookies) to serve ads based on a visitor&apos;s prior
                visits to this website or other websites on the internet.
              </li>
              <li>
                Google&apos;s use of advertising cookies enables Google and its partners to serve
                relevant advertisements to users based on their visit to MY ROSE and/or other sites
                on the internet.
              </li>
              <li>
                Visitors may opt out of personalized advertising at any time by visiting{' '}
                <a
                  href="https://adssettings.google.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#FDA4BA] underline"
                >
                  Google Ads Settings
                </a>{' '}
                (or{' '}
                <a
                  href="https://www.aboutads.info/choices/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#FDA4BA] underline"
                >
                  www.aboutads.info/choices
                </a>
                ).
              </li>
              <li>
                To learn more about how Google collects and processes data when you visit partner
                websites or apps, please review{' '}
                <a
                  href="https://policies.google.com/technologies/partner-sites"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#FDA4BA] underline"
                >
                  How Google uses information from sites or apps that use our services
                </a>
                .
              </li>
              <li>
                No third-party advertising scripts or ad units are placed on private member
                portals, checkout screens, or gated profile pages.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-white sm:text-2xl">
              4. Permission-Based Location Lookup
            </h2>
            <p className="mt-2">
              Location filtering occurs only when you select a city or grant explicit browser
              permission. Coordinates are resolved to a general town or Local Government Area (such
              as Uyo, Eket, Ikot Ekpene, or Oron) and are never tracked continuously or exposed as
              precise GPS coordinates to other users.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-white sm:text-2xl">
              5. Payment Security &amp; Meet-Up Verification Codes
            </h2>
            <p className="mt-2">
              Online payments in Nigerian Naira (₦) are processed securely via Paystack. MY ROSE
              never stores raw debit card numbers or banking PINs on its servers. Each confirmed
              booking generates a private 6-digit Meet-Up Satisfaction Code visible solely to the
              customer to confirm mutual satisfaction upon meeting.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-white sm:text-2xl">
              6. Your Data Rights &amp; Consent Withdrawal
            </h2>
            <p className="mt-2">
              Members, customers, and visitors may request access, correction, cookie preference
              updates, suspension, or permanent deletion of their personal data at any time through
              our{' '}
              <Link href="/contact" className="font-semibold text-[#FDA4BA] underline">
                Contact &amp; Support desk
              </Link>{' '}
              or read more about our community standards on our{' '}
              <Link href="/about" className="font-semibold text-[#FDA4BA] underline">
                About &amp; Editorial Guidelines
              </Link>{' '}
              page.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
