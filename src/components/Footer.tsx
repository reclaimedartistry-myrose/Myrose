'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function Footer({ hasBottomDock = false }: { hasBottomDock?: boolean }) {
  const pathname = usePathname();

  // Keep the home page (/) a pure blank space with only the Rose
  if (pathname === '/') {
    return null;
  }

  return (
    <footer className={`relative z-10 pt-6 ${hasBottomDock ? 'pb-20' : 'pb-8'}`}>
      <div className="mx-auto max-w-3xl px-4 text-center">
        <div className="flex flex-wrap items-center justify-center gap-x-3.5 gap-y-2 text-[11px] font-medium text-[#8C616F]">
          <Link href="/member/register" className="transition hover:-translate-y-0.5 hover:text-[#FFE4EC]">
            Become a Rose
          </Link>
          <span>•</span>
          <Link href="/safety" className="transition hover:-translate-y-0.5 hover:text-[#FFE4EC]">
            Safety
          </Link>
          <span>•</span>
          <Link href="/privacy" className="transition hover:-translate-y-0.5 hover:text-[#FFE4EC]">
            Privacy
          </Link>
          <span>•</span>
          <Link href="/terms" className="transition hover:-translate-y-0.5 hover:text-[#FFE4EC]">
            Terms
          </Link>
          <span>•</span>
          <Link href="/contact" className="transition hover:-translate-y-0.5 hover:text-[#FFE4EC]">
            Support
          </Link>
          <span>•</span>
          <Link href="/admin/login" className="transition hover:-translate-y-0.5 hover:text-[#FFE4EC]">
            Staff
          </Link>
        </div>
        <p className="mt-2 text-[10px] leading-relaxed tracking-wide text-[#5E3B47]">
          © {new Date().getFullYear()} MY ROSE • Strictly 18+ Verified Adults • Akwa Ibom, Nigeria
        </p>
      </div>
    </footer>
  );
}
