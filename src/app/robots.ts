import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = (
    process.env.NEXT_PUBLIC_APP_URL || 'https://myrose-livid.vercel.app'
  ).replace(/\/$/, '');

  const disallowedPrivatePaths = [
    '/api/',
    '/admin/',
    '/member/',
    '/account/',
    '/bookings/',
    '/checkout/',
    '/payment/',
    '/discover',
    '/profiles/',
    '/membership/',
    '/verify-email',
    '/auth/',
  ];

  return {
    rules: [
      {
        userAgent: 'Mediapartners-Google',
        allow: ['/', '/about', '/safety', '/privacy', '/terms', '/contact', '/ads.txt'],
        disallow: disallowedPrivatePaths,
      },
      {
        userAgent: '*',
        allow: ['/', '/about', '/safety', '/privacy', '/terms', '/contact', '/ads.txt'],
        disallow: disallowedPrivatePaths,
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
