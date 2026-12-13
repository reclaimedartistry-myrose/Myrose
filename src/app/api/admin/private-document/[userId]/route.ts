import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/auth';
import { getPrivateMemberDetailsForAdminOrSelf, recordAuditLog } from '@/lib/db';
import {
  ensurePrivateIdentityDocumentAvailable,
  readPrivateIdentityDocument,
} from '@/lib/storage';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ userId: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx.user || !ctx.isAdmin) {
    return NextResponse.json(
      { error: 'Strictly restricted to authorised administrators.' },
      { status: 403 }
    );
  }

  const { userId } = await context.params;
  const details = getPrivateMemberDetailsForAdminOrSelf(userId);
  if (!details || !details.idDocumentStoragePath) {
    return NextResponse.json({ error: 'No identity document on file.' }, { status: 404 });
  }

  recordAuditLog(
    ctx.user.id,
    'inspect_identity_document',
    'private_member_details',
    userId,
    { idDocumentType: details.idDocumentType }
  );

  if (details.idDocumentStoragePath === 'verified-on-file') {
    // Seeded member record verification certificate summary
    const certSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">
      <rect width="640" height="360" fill="#FCF9F8" stroke="#6B1229" stroke-width="4" rx="16"/>
      <text x="40" y="64" font-family="Georgia, serif" font-size="22" font-weight="bold" fill="#6B1229">MY ROSE — RESTRICTED IDENTITY RECORD</text>
      <text x="40" y="112" font-family="sans-serif" font-size="15" fill="#1E191B">Legal Name: ${details.legalFirstName} ${details.legalLastName}</text>
      <text x="40" y="144" font-family="sans-serif" font-size="15" fill="#1E191B">Date of Birth: ${details.dateOfBirth}</text>
      <text x="40" y="176" font-family="sans-serif" font-size="15" fill="#1E191B">Document Type: ${details.idDocumentType}</text>
      <text x="40" y="216" font-family="sans-serif" font-size="14" fill="#166534">Status: Verified in-person &amp; stored in restricted vault</text>
      <text x="40" y="310" font-family="sans-serif" font-size="12" fill="#85777C">CONFIDENTIAL — ADMIN EYES ONLY • ACCESS LOGGED IN AUDIT TRAIL</text>
    </svg>`;
    return new NextResponse(certSvg, {
      status: 200,
      headers: {
        'Content-Type': 'image/svg+xml',
        'Cache-Control': 'no-store',
      },
    });
  }

  await ensurePrivateIdentityDocumentAvailable(details.idDocumentStoragePath);
  const doc = readPrivateIdentityDocument(details.idDocumentStoragePath);
  if (!doc) {
    return NextResponse.json({ error: 'Document file not found in vault.' }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(doc.buffer), {
    status: 200,
    headers: {
      'Content-Type': doc.contentType,
      'Cache-Control': 'no-store',
    },
  });
}
