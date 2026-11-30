import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';

export default function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <div className="card-rose p-7 sm:p-10">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-burgundy-50 px-3 py-1 text-xs font-semibold text-burgundy-700">
          <ShieldCheck className="h-3.5 w-3.5" />
          Nigeria Data Protection Act (NDPA) Aligned
        </div>

        <h1 className="mt-4 font-serif text-4xl font-bold text-charcoal">Privacy Policy</h1>
        <p className="mt-2 text-xs text-charcoal-muted">Last updated: November 2026</p>

        <div className="mt-6 space-y-6 text-sm leading-relaxed text-charcoal-secondary">
          <section>
            <h2 className="font-serif text-2xl font-bold text-charcoal">
              1. Commitment to Member &amp; Customer Privacy
            </h2>
            <p className="mt-2">
              MY ROSE operates an adult-only (18+) social discovery platform serving Akwa Ibom State
              and Nigeria. Protecting the dignity, identity, and physical safety of our female
              members and paying customers is foundational to our architecture.
            </p>
          </section>

          <section>
            <h2 className="font-serif text-2xl font-bold text-charcoal">
              2. Strict Separation of Public vs. Private Member Records
            </h2>
            <p className="mt-2">
              Female member applications separate public profile content from confidential
              verification records:
            </p>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>
                <strong>Public Discovery Information:</strong> Only your chosen nickname, age,
                general town/LGA, biography, interests, personality, and explicitly approved
                photographs are visible to verified daily membership holders.
              </li>
              <li>
                <strong>Restricted Administrative Vault:</strong> Legal names, residential
                addresses, private telephone numbers, emergency contacts, and government identity
                documents are stored in an isolated, access-controlled database area accessible
                exclusively to authorised administrators. They are never exposed to customers.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="font-serif text-2xl font-bold text-charcoal">
              3. Permission-Based Location Lookup
            </h2>
            <p className="mt-2">
              Location detection occurs only when you grant explicit browser permission. Coordinates
              are resolved to a general town or Local Government Area (such as Uyo, Eket, Ikot
              Ekpene, or Oron) and are never stored continuously or displayed as precise GPS
              locations to other users.
            </p>
          </section>

          <section>
            <h2 className="font-serif text-2xl font-bold text-charcoal">
              4. Payment Processing &amp; Security
            </h2>
            <p className="mt-2">
              Daily membership payments in Nigerian Naira (₦) are processed via Paystack. MY ROSE
              does not store raw debit card numbers or banking PINs on its servers; we record only
              server-verified transaction references and pass activation timestamps.
            </p>
          </section>

          <section>
            <h2 className="font-serif text-2xl font-bold text-charcoal">
              5. Your Data Rights &amp; Consent Withdrawal
            </h2>
            <p className="mt-2">
              Members and customers may request correction, suspension, or permanent deletion of
              their profile and personal data at any time through our{' '}
              <Link href="/contact" className="font-semibold text-burgundy-700 underline">
                Contact &amp; Support desk
              </Link>
              .
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
