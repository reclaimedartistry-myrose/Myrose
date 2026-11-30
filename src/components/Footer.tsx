import Link from 'next/link';

export function Footer() {
  return (
    <footer className="border-t border-[#EFE4E6] bg-white pb-24 pt-12 md:pb-12">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="flex items-center gap-2.5">
              <img
                src="/icons/icon-192.png"
                alt="My Rose"
                className="h-8 w-8 rounded-lg object-cover"
              />
              <span className="font-serif text-xl font-bold tracking-wider text-burgundy-700">
                MY ROSE
              </span>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-charcoal-secondary">
              Discover. Connect. Find Your Rose. Curated adult social discovery &amp; romantic
              companionship across Akwa Ibom State and Nigeria.
            </p>
            <p className="mt-3 inline-flex items-center rounded-full bg-burgundy-50 px-3 py-1 text-xs font-semibold text-burgundy-700">
              Strictly 18+ Adults Only
            </p>
          </div>

          <div>
            <h3 className="font-serif text-base font-bold text-charcoal">Discovery</h3>
            <ul className="mt-3 space-y-2 text-sm text-charcoal-secondary">
              <li>
                <Link href="/discover?location=Uyo" className="hover:text-burgundy-700">
                  Uyo, Akwa Ibom
                </Link>
              </li>
              <li>
                <Link href="/discover?location=Eket" className="hover:text-burgundy-700">
                  Eket &amp; Ibeno
                </Link>
              </li>
              <li>
                <Link href="/discover?location=Ikot+Ekpene" className="hover:text-burgundy-700">
                  Ikot Ekpene &amp; Abak
                </Link>
              </li>
              <li>
                <Link href="/discover?location=Oron" className="hover:text-burgundy-700">
                  Oron, Itu &amp; Etinan
                </Link>
              </li>
              <li>
                <Link href="/membership/paywall" className="hover:text-burgundy-700">
                  24-Hour Access Pass
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-serif text-base font-bold text-charcoal">Membership &amp; Portal</h3>
            <ul className="mt-3 space-y-2 text-sm text-charcoal-secondary">
              <li>
                <Link href="/register" className="hover:text-burgundy-700">
                  Customer Registration
                </Link>
              </li>
              <li>
                <Link href="/member/register" className="hover:text-burgundy-700">
                  Female Member Registration
                </Link>
              </li>
              <li>
                <Link href="/member/status" className="hover:text-burgundy-700">
                  Application Status
                </Link>
              </li>
              <li>
                <Link href="/admin/login" className="hover:text-burgundy-700">
                  Administrator Portal
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-serif text-base font-bold text-charcoal">Trust, Legal &amp; Safety</h3>
            <ul className="mt-3 space-y-2 text-sm text-charcoal-secondary">
              <li>
                <Link href="/safety" className="hover:text-burgundy-700">
                  Report &amp; Safety Centre
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-burgundy-700">
                  Privacy Policy (NDPA Compliant)
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-burgundy-700">
                  Terms &amp; Conditions
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-burgundy-700">
                  Contact &amp; Support
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-[#EFE4E6] pt-6 text-xs text-charcoal-muted sm:flex-row">
          <p>© {new Date().getFullYear()} MY ROSE Nigeria. All rights reserved.</p>
          <p>Dignified Adult Social Discovery • Zero Tolerance for Non-Consensual Conduct</p>
        </div>
      </div>
    </footer>
  );
}
