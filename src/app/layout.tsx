import type { Metadata, Viewport } from 'next';
import '@fontsource/cormorant-garamond/400.css';
import '@fontsource/cormorant-garamond/600.css';
import '@fontsource/cormorant-garamond/700.css';
import '@fontsource-variable/plus-jakarta-sans';
import './globals.css';
import { getAuthContext } from '@/lib/auth';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { PwaInstallPrompt } from '@/components/PwaInstallPrompt';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: {
    default: 'MY ROSE — Discover. Connect. Find Your Rose.',
    template: '%s | MY ROSE',
  },
  description:
    'Premium adult dating and social-discovery platform in Akwa Ibom State, Nigeria. Discover verified female member profiles around Uyo, Eket, Ikot Ekpene, Oron & beyond.',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'My Rose',
  },
  icons: {
    icon: '/favicon.png',
    apple: '/apple-touch-icon.png',
  },
};

export const viewport: Viewport = {
  themeColor: '#6B1229',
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

  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col bg-warmwhite text-charcoal antialiased">
        <Navbar
          user={ctx.user}
          isAdmin={ctx.isAdmin}
          activeMembership={ctx.activeMembership}
        />
        <main className="flex-1">{children}</main>
        <Footer />
        <PwaInstallPrompt />
      </body>
    </html>
  );
}
