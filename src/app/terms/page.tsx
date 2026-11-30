import Link from 'next/link';

export default function TermsAndConditionsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <div className="card-rose p-7 sm:p-10">
        <span className="text-xs font-semibold uppercase tracking-widest text-burgundy-700">
          Platform Agreement • Strictly 18+
        </span>
        <h1 className="mt-2 font-serif text-4xl font-bold text-charcoal">
          Terms and Conditions
        </h1>
        <p className="mt-2 text-xs text-charcoal-muted">Effective Date: November 2026</p>

        <div className="mt-6 space-y-6 text-sm leading-relaxed text-charcoal-secondary">
          <section>
            <h2 className="font-serif text-2xl font-bold text-charcoal">
              1. Adult Eligibility (18+ Only)
            </h2>
            <p className="mt-2">
              By accessing or registering on MY ROSE, you represent and warrant that you are at
              least 18 years of age. Any account suspected of belonging to a minor is immediately
              terminated.
            </p>
          </section>

          <section>
            <h2 className="font-serif text-2xl font-bold text-charcoal">
              2. Nature of Platform &amp; Respectful Companionship
            </h2>
            <p className="mt-2">
              MY ROSE is an adult dating, social-discovery, and consensual companionship platform.
              Profiles focus strictly on genuine social connection, lifestyle interests, and
              romantic dating. Transactional sexual-service pricing, solicitation, harassment,
              coercion, or non-consensual conduct are strictly prohibited and result in immediate
              permanent suspension.
            </p>
          </section>

          <section>
            <h2 className="font-serif text-2xl font-bold text-charcoal">
              3. Daily Membership Access Rules
            </h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>
                Customer discovery access operates on a paid daily pass model settled in Nigerian
                Naira (₦) via Paystack.
              </li>
              <li>
                Each pass activates only upon server-side payment verification and remains active
                for the exact configured duration (24 hours from payment confirmation).
              </li>
              <li>
                Passes do not automatically renew; customers may voluntarily renew access at any
                time.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="font-serif text-2xl font-bold text-charcoal">
              4. Pre-Approved Female Member Curation
            </h2>
            <p className="mt-2">
              Female member registration requires prior email authorisation from the MY ROSE
              administrator. Submitting an application does not guarantee publication; administrators
              reserve full discretion to approve, request corrections, reject, or suspend any
              profile or photograph.
            </p>
          </section>

          <section>
            <h2 className="font-serif text-2xl font-bold text-charcoal">
              5. Privacy &amp; Anti-Scraping Rules
            </h2>
            <p className="mt-2">
              Copying, screenshotting, redistributing, or republishing member photographs or
              biographies outside MY ROSE is strictly forbidden. Report violations immediately via
              the{' '}
              <Link href="/safety" className="font-semibold text-burgundy-700 underline">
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
