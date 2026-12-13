import { NextResponse } from 'next/server';

export async function GET() {
  const rawPub =
    process.env.NEXT_PUBLIC_ADSENSE_PUBLISHER_ID ||
    process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID ||
    '';
  const normalizedPub = rawPub.trim().replace(/^ca-/, '');

  const body = normalizedPub.startsWith('pub-')
    ? `google.com, ${normalizedPub}, DIRECT, f08c47fec0942fa0\n`
    : `# MY ROSE Authorized Digital Sellers (ads.txt)\n# Set NEXT_PUBLIC_ADSENSE_CLIENT_ID=ca-pub-XXXXXXXXXXXXXXXX in environment variables to publish your live AdSense seller record.\n`;

  return new NextResponse(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
