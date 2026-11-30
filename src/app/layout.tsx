import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/inter';
import '@fontsource-variable/plus-jakarta-sans';
import './globals.css';
import { getAuthContext } from '@/lib/auth';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { PwaInstallPrompt } from '@/components/PwaInstallPrompt';
import { InteractiveEffectsLayer } from '@/components/InteractiveEffectsLayer';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: {
    default: 'MY ROSE — Discover. Connect. Find Your Rose.',
    template: '%s | MY ROSE',
  },
  description:
    'Private 18+ social discovery and curated companionship across Akwa Ibom State & Nigeria.',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'My Rose',
  },
  icons: {
    icon: '/favicon.png',
    apple: '/apple-touch-icon.png',
  },
};

export const viewport: Viewport = {
  themeColor: '#0D0407',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await getAuthContext();
  const hasPaidPass = Boolean(ctx.activeMembership);

  return (
    <html lang="en" className="dark">
      <body className="flex min-h-screen w-full max-w-full flex-col overflow-x-clip bg-[#0D0407] text-[#FFF6F8] antialiased selection:bg-[#E11D48] selection:text-white">
        <InteractiveEffectsLayer />
        <Navbar
          user={ctx.user}
          isAdmin={ctx.isAdmin}
          activeMembership={ctx.activeMembership}
        />
        <main className="relative z-10 min-w-0 w-full max-w-full flex-1 overflow-x-clip">
          {children}
        </main>
        <Footer hasBottomDock={hasPaidPass} />
        <PwaInstallPrompt />
      </body>
    </html>
  );
}
