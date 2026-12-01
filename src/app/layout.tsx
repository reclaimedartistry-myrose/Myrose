import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/inter';
import '@fontsource-variable/plus-jakarta-sans';
import './globals.css';
import { getAuthContext } from '@/lib/auth';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { PwaInstallPrompt } from '@/components/PwaInstallPrompt';
import { InteractiveEffectsLayer } from '@/components/InteractiveEffectsLayer';
import { GlobalTalkToAgentFab } from '@/components/TalkToAgentFab';
import { CookieConsentBanner } from '@/components/CookieConsentBanner';
import { GoogleAdsenseGuard } from '@/components/GoogleAdsenseGuard';
import { ActionToastViewport } from '@/components/ActionToast';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: {
    default: 'MY ROSE — Verified Social Networking & Lifestyle Connections',
    template: '%s | MY ROSE',
  },
  description:
    'Verified 18+ social networking, cultural dining etiquette, and curated event introductions across Akwa Ibom State & Nigeria.',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'My Rose',
  },
  icons: {
    icon: '/favicon.png?v=4',
    apple: '/apple-touch-icon.png?v=4',
  },
};

export const viewport: Viewport = {
  themeColor: '#0D0407',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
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
      <body className="flex h-[100dvh] max-h-[100dvh] w-full max-w-[100vw] flex-col overflow-hidden overscroll-none bg-[#0D0407] text-[#FFF6F8] antialiased selection:bg-[#E11D48] selection:text-white md:h-auto md:max-h-none md:min-h-screen md:overflow-x-clip md:overflow-y-visible">
        <InteractiveEffectsLayer />
        <ActionToastViewport />
        <Navbar
          user={ctx.user}
          isAdmin={ctx.isAdmin}
          activeMembership={ctx.activeMembership}
        />
        <div
          id="myrose-stage"
          className="relative z-10 flex min-h-0 min-w-0 w-full max-w-full flex-1 flex-col overflow-x-hidden overflow-y-auto overscroll-contain md:overflow-visible"
        >
          <main className="relative min-w-0 w-full max-w-full flex-1 overflow-x-clip">
            {children}
          </main>
          <Footer hasBottomDock={hasPaidPass} />
        </div>
        <GlobalTalkToAgentFab
          hasFloatingRoseMenu={hasPaidPass}
          userName={ctx.user?.fullName}
        />
        <GoogleAdsenseGuard />
        <CookieConsentBanner />
        <PwaInstallPrompt />
      </body>
    </html>
  );
}
