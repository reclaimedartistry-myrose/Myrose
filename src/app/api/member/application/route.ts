import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/auth';
import {
  getDb,
  getPendingProfileChangeRequest,
  getPlatformSettings,
  getPrivateMemberDetailsForAdminOrSelf,
  upsertPendingProfileChangeRequest,
} from '@/lib/db';
import { calculateAgeFromDob, sanitizeText } from '@/lib/security';
import { clampOvernightPrice, clampShortTimePrice } from '@/lib/booking-pricing';
import { sendPlatformNotification } from '@/lib/email';
import { flushToSupabase } from '@/lib/supabase/persistence';

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx.user || ctx.user.role !== 'member') {
    return NextResponse.json({ error: 'Member authentication required.' }, { status: 401 });
  }

  const db = getDb();
  const profileRow = db
    .prepare(`SELECT * FROM member_profiles WHERE user_id = ? LIMIT 1`)
    .get(ctx.user.id) as Record<string, unknown> | undefined;

  const appRow = db
    .prepare(`SELECT * FROM profile_applications WHERE user_id = ? LIMIT 1`)
    .get(ctx.user.id) as Record<string, unknown> | undefined;

  const privateDetails = getPrivateMemberDetailsForAdminOrSelf(ctx.user.id);

  const photos = db
    .prepare(
      `SELECT id, photo_url, is_primary, approval_status, display_order, created_at
       FROM member_photos
       WHERE user_id = ?
       ORDER BY is_primary DESC, display_order ASC, created_at ASC`
    )
    .all(ctx.user.id);

  const notifications = db
    .prepare(
      `SELECT id, event_type, subject, body_text, created_at
       FROM notifications
       WHERE user_id = ? OR recipient_email = ?
       ORDER BY created_at DESC LIMIT 15`
    )
    .all(ctx.user.id, ctx.user.email);

  const pendingChangeRequest = getPendingProfileChangeRequest(ctx.user.id, db);

  return NextResponse.json({
    user: ctx.user,
    pendingChangeRequest,
    profile: profileRow
      ? {
          id: String(profileRow.id),
          nickname: String(profileRow.nickname || ''),
          age: Number(profileRow.age || 18),
          generalLocation: String(profileRow.general_location || 'Uyo, Akwa Ibom'),
          state: String(profileRow.state || 'Akwa Ibom'),
          lga: String(profileRow.lga || 'Uyo'),
          priceTagNgn: clampShortTimePrice(profileRow.short_time_price_ngn ?? profileRow.price_tag_ngn),
          shortTimePriceNgn: clampShortTimePrice(profileRow.short_time_price_ngn ?? profileRow.price_tag_ngn),
          overnightPriceNgn: clampOvernightPrice(profileRow.overnight_price_ngn),
          shortBio: String(profileRow.short_bio || ''),
          aboutMe: String(profileRow.about_me || ''),
          interests: safeParseArr(profileRow.interests_json),
          hobbies: safeParseArr(profileRow.hobbies_json),
          personality: String(profileRow.personality || ''),
          connectionPreference: String(profileRow.connection_preference || ''),
          languages: safeParseArr(profileRow.languages_json),
          primaryPhotoUrl: String(profileRow.primary_photo_url || ''),
          status: String(profileRow.status),
          approvedAt: profileRow.approved_at ? String(profileRow.approved_at) : null,
        }
      : null,
    privateDetails,
    application: appRow
      ? {
          id: String(appRow.id),
          status: String(appRow.status),
          correctionNotes: appRow.correction_notes ? String(appRow.correction_notes) : null,
          adminNotes: appRow.admin_notes ? String(appRow.admin_notes) : null,
          submittedAt: appRow.submitted_at ? String(appRow.submitted_at) : null,
          reviewedAt: appRow.reviewed_at ? String(appRow.reviewed_at) : null,
          lastSavedAt: String(appRow.last_saved_at),
        }
      : null,
    photos,
    notifications,
  });
}

export async function PUT(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx.user || ctx.user.role !== 'member') {
    return NextResponse.json({ error: 'Member authentication required.' }, { status: 401 });
  }

  const body = (await req.json()) as {
    action: 'save_draft' | 'submit';
    // Section A
    nickname?: string;
    legalFirstName?: string;
    legalLastName?: string;
    dateOfBirth?: string;
    generalLocation?: string;
    state?: string;
    lga?: string;
    // Section B (Private)
    residentialAddress?: string;
    phoneNumber?: string;
    emergencyContactName?: string;
    emergencyContactPhone?: string;
    emergencyContactRelationship?: string;
    idDocumentType?: string;
    // Section C (Public)
    priceTagNgn?: number;
    shortTimePriceNgn?: number;
    overnightPriceNgn?: number;
    shortBio?: string;
    aboutMe?: string;
    interests?: string[];
    hobbies?: string[];
    personality?: string;
    connectionPreference?: string;
    languages?: string[];
    // Section D (Consent)
    consentAccurateInfo?: boolean;
    consentAge18?: boolean;
    consentProfileReview?: boolean;
    consentDisplayPhotos?: boolean;
    consentDisplayPublicInfo?: boolean;
    consentTermsPrivacy?: boolean;
  };

  const db = getDb();
  const nowIso = new Date().toISOString();

  const currentApp = db
    .prepare(`SELECT status FROM profile_applications WHERE user_id = ? LIMIT 1`)
    .get(ctx.user.id) as { status: string } | undefined;

  const currentProfile = db
    .prepare(`SELECT id, status, age FROM member_profiles WHERE user_id = ? LIMIT 1`)
    .get(ctx.user.id) as { id: string; status: string; age?: number } | undefined;

  const isAlreadyApproved =
    currentApp?.status === 'approved' || currentProfile?.status === 'approved';
  const isCurrentlySuspended = currentProfile?.status === 'suspended';

  const dob = sanitizeText(body.dateOfBirth, 20);
  const calculatedAge = dob
    ? calculateAgeFromDob(dob)
    : Math.max(18, Number(currentProfile?.age || 21));

  if (body.action === 'submit') {
    if (dob && (calculatedAge < 18 || calculatedAge > 99)) {
      return NextResponse.json(
        { error: 'Valid date of birth confirming you are at least 18 years old is required.' },
        { status: 400 }
      );
    }

    if (isAlreadyApproved) {
      if (!sanitizeText(body.nickname, 60)) {
        return NextResponse.json(
          { error: 'Display nickname cannot be empty.' },
          { status: 400 }
        );
      }
    } else {
      if (!dob || calculatedAge < 18 || calculatedAge > 99) {
        return NextResponse.json(
          { error: 'Valid date of birth confirming you are at least 18 years old is required.' },
          { status: 400 }
        );
      }
      if (
        !sanitizeText(body.nickname, 60) ||
        !sanitizeText(body.legalFirstName, 80) ||
        !sanitizeText(body.legalLastName, 80) ||
        !sanitizeText(body.generalLocation, 120) ||
        !sanitizeText(body.state, 60) ||
        !sanitizeText(body.lga, 80)
      ) {
        return NextResponse.json(
          { error: 'Please complete all Section A Personal Information fields.' },
          { status: 400 }
        );
      }
      if (
        !sanitizeText(body.residentialAddress, 300) ||
        !sanitizeText(body.phoneNumber, 40) ||
        !sanitizeText(body.emergencyContactName, 120) ||
        !sanitizeText(body.emergencyContactPhone, 40)
      ) {
        return NextResponse.json(
          { error: 'Please complete all Section B Private Residential & Emergency Contact fields.' },
          { status: 400 }
        );
      }
      if (
        !sanitizeText(body.shortBio, 300) ||
        !sanitizeText(body.aboutMe, 2000) ||
        !sanitizeText(body.personality, 500) ||
        !sanitizeText(body.connectionPreference, 200)
      ) {
        return NextResponse.json(
          { error: 'Please complete all Section C Public Profile fields.' },
          { status: 400 }
        );
      }

      const photoCount = db
        .prepare(`SELECT COUNT(*) AS cnt FROM member_photos WHERE user_id = ?`)
        .get(ctx.user.id) as { cnt: number };
      if (photoCount.cnt < 1) {
        return NextResponse.json(
          { error: 'Please upload at least one genuine profile photograph in Section C before submitting.' },
          { status: 400 }
        );
      }

      if (
        !body.consentAccurateInfo ||
        !body.consentAge18 ||
        !body.consentProfileReview ||
        !body.consentDisplayPhotos ||
        !body.consentDisplayPublicInfo ||
        !body.consentTermsPrivacy
      ) {
        return NextResponse.json(
          { error: 'You must confirm all six Verification and Consent declarations in Section D.' },
          { status: 400 }
        );
      }
    }
  }

  const safeAge = Math.max(18, calculatedAge || 18);
  const interests = Array.isArray(body.interests)
    ? body.interests.map((x) => sanitizeText(x, 50)).filter(Boolean)
    : [];
  const hobbies = Array.isArray(body.hobbies)
    ? body.hobbies.map((x) => sanitizeText(x, 50)).filter(Boolean)
    : [];
  const languages = Array.isArray(body.languages)
    ? body.languages.map((x) => sanitizeText(x, 50)).filter(Boolean)
    : [];

  const primaryPhotoRow = db
    .prepare(
      `SELECT photo_url FROM member_photos WHERE user_id = ? ORDER BY is_primary DESC, display_order ASC LIMIT 1`
    )
    .get(ctx.user.id) as { photo_url: string } | undefined;

  const stateVal = sanitizeText(body.state, 60) || 'Akwa Ibom';
  const lgaVal = sanitizeText(body.lga, 80) || 'Uyo';
  const generalLocationVal =
    sanitizeText(body.generalLocation, 120) || `${lgaVal}, ${stateVal}`;
  const cleanShortTime =
    body.shortTimePriceNgn || body.priceTagNgn
      ? clampShortTimePrice(body.shortTimePriceNgn ?? body.priceTagNgn)
      : undefined;
  const cleanOvernight = body.overnightPriceNgn
    ? clampOvernightPrice(body.overnightPriceNgn)
    : undefined;

  // For already-approved Roses: ANY profile edit MUST be approved by the Administrator first,
  // while keeping her currently approved profile 100% live & visible in the meantime!
  if (isAlreadyApproved && !isCurrentlySuspended && currentProfile) {
    db.prepare(
      `UPDATE profile_applications
       SET status = 'approved',
           draft_json = ?,
           last_saved_at = ?,
           updated_at = ?
       WHERE user_id = ?`
    ).run(JSON.stringify(body), nowIso, nowIso, ctx.user.id);

    if (body.action !== 'submit') {
      return NextResponse.json({
        ok: true,
        status: 'approved',
        pendingAdminApproval: Boolean(getPendingProfileChangeRequest(ctx.user.id, db)),
        lastSavedAt: nowIso,
        message:
          'Draft edits saved privately. Click "Submit Changes for Admin Approval" when ready to publish.',
      });
    }

    const changeReq = upsertPendingProfileChangeRequest({
      userId: ctx.user.id,
      profileId: currentProfile.id,
      partialChanges: {
        nickname: sanitizeText(body.nickname, 60) || undefined,
        age: safeAge,
        dateOfBirth: dob || undefined,
        generalLocation: generalLocationVal,
        state: stateVal,
        lga: lgaVal,
        shortTimePriceNgn: cleanShortTime,
        overnightPriceNgn: cleanOvernight,
        shortBio: sanitizeText(body.shortBio, 300),
        aboutMe: sanitizeText(body.aboutMe, 2500),
        interests,
        hobbies,
        personality: sanitizeText(body.personality, 600),
        connectionPreference: sanitizeText(body.connectionPreference, 200),
        languages,
        legalFirstName: sanitizeText(body.legalFirstName, 80) || undefined,
        legalLastName: sanitizeText(body.legalLastName, 80) || undefined,
        residentialAddress: sanitizeText(body.residentialAddress, 300) || undefined,
        phoneNumber: sanitizeText(body.phoneNumber, 40) || undefined,
        emergencyContactName: sanitizeText(body.emergencyContactName, 120) || undefined,
        emergencyContactPhone: sanitizeText(body.emergencyContactPhone, 40) || undefined,
        emergencyContactRelationship:
          sanitizeText(body.emergencyContactRelationship, 60) || undefined,
        idDocumentType: sanitizeText(body.idDocumentType, 80) || undefined,
      },
    });

    const settings = getPlatformSettings();
    await sendPlatformNotification({
      recipientEmail: settings.adminEmail,
      eventType: 'application_submitted',
      subject: `Profile Update Request Awaiting Approval: ${sanitizeText(body.nickname, 60) || ctx.user.fullName}`,
      bodyText: `Approved Rose ${ctx.user.email} has requested profile changes (${changeReq.summaryText}). Review and approve or decline in Profile Management.`,
      actionUrl: `${req.nextUrl.origin}/admin/profiles`,
    });

    await flushToSupabase([
      'member_profiles',
      'profile_change_requests',
      'notifications',
    ]);

    return NextResponse.json({
      ok: true,
      status: 'approved',
      pendingAdminApproval: true,
      pendingChangeRequest: changeReq,
      lastSavedAt: nowIso,
      message:
        'Your requested profile changes have been sent to the Administrator for approval. Your previously approved profile remains live while under review.',
    });
  }

  let nextProfileStatus = 'draft';
  let nextAppStatus = currentApp?.status || 'draft';

  if (isCurrentlySuspended) {
    // Suspended accounts cannot re-queue themselves for approval
    nextProfileStatus = 'suspended';
    nextAppStatus = currentApp?.status === 'approved' ? 'approved' : currentApp?.status || 'draft';
  } else if (body.action === 'submit') {
    nextProfileStatus = 'pending_review';
    nextAppStatus = 'pending_review';
  } else if (currentApp?.status === 'corrections_requested') {
    nextProfileStatus = 'draft';
    nextAppStatus = 'corrections_requested';
  }

  db.prepare(
    `UPDATE member_profiles
     SET nickname = ?,
         age = ?,
         general_location = ?,
         state = ?,
         lga = ?,
         price_tag_ngn = COALESCE(?, price_tag_ngn),
         short_time_price_ngn = COALESCE(?, short_time_price_ngn),
         overnight_price_ngn = COALESCE(?, overnight_price_ngn),
         short_bio = ?,
         about_me = ?,
         interests_json = ?,
         hobbies_json = ?,
         personality = ?,
         connection_preference = ?,
         languages_json = ?,
         primary_photo_url = COALESCE(?, primary_photo_url),
         status = ?,
         updated_at = ?
     WHERE user_id = ?`
  ).run(
    sanitizeText(body.nickname, 60) || ctx.user.fullName.split(' ')[0] || 'Rose',
    safeAge,
    generalLocationVal,
    stateVal,
    lgaVal,
    cleanShortTime ?? null,
    cleanShortTime ?? null,
    cleanOvernight ?? null,
    sanitizeText(body.shortBio, 300),
    sanitizeText(body.aboutMe, 2500),
    JSON.stringify(interests),
    JSON.stringify(hobbies),
    sanitizeText(body.personality, 600),
    sanitizeText(body.connectionPreference, 200),
    JSON.stringify(languages),
    primaryPhotoRow?.photo_url || null,
    nextProfileStatus,
    nowIso,
    ctx.user.id
  );

  db.prepare(
    `UPDATE private_member_details
     SET legal_first_name = ?,
         legal_last_name = ?,
         date_of_birth = ?,
         residential_address = ?,
         phone_number = ?,
         emergency_contact_name = ?,
         emergency_contact_phone = ?,
         emergency_contact_relationship = ?,
         id_document_type = ?,
         consent_accurate_info = ?,
         consent_age_18 = ?,
         consent_profile_review = ?,
         consent_display_photos = ?,
         consent_display_public_info = ?,
         consent_terms_privacy = ?,
         consented_at = CASE WHEN ? = 1 THEN ? ELSE consented_at END,
         updated_at = ?
     WHERE user_id = ?`
  ).run(
    sanitizeText(body.legalFirstName, 80),
    sanitizeText(body.legalLastName, 80),
    dob,
    sanitizeText(body.residentialAddress, 300),
    sanitizeText(body.phoneNumber, 40),
    sanitizeText(body.emergencyContactName, 120),
    sanitizeText(body.emergencyContactPhone, 40),
    sanitizeText(body.emergencyContactRelationship, 60),
    sanitizeText(body.idDocumentType, 80),
    body.consentAccurateInfo ? 1 : 0,
    body.consentAge18 ? 1 : 0,
    body.consentProfileReview ? 1 : 0,
    body.consentDisplayPhotos ? 1 : 0,
    body.consentDisplayPublicInfo ? 1 : 0,
    body.consentTermsPrivacy ? 1 : 0,
    body.action === 'submit' ? 1 : 0,
    nowIso,
    nowIso,
    ctx.user.id
  );

  if (dob && calculatedAge >= 18) {
    db.prepare(
      `UPDATE users SET date_of_birth = ?, age_verified = 1, age_verified_at = ?, updated_at = ? WHERE id = ?`
    ).run(dob, nowIso, nowIso, ctx.user.id);
  }

  db.prepare(
    `UPDATE profile_applications
     SET status = ?,
         draft_json = ?,
         submitted_at = CASE WHEN ? = 'submit' THEN ? ELSE submitted_at END,
         last_saved_at = ?,
         updated_at = ?
     WHERE user_id = ?`
  ).run(
    nextAppStatus,
    JSON.stringify(body),
    body.action,
    nowIso,
    nowIso,
    nowIso,
    ctx.user.id
  );

  if (body.action === 'submit' && !isAlreadyApproved && !isCurrentlySuspended) {
    const settings = getPlatformSettings();
    await sendPlatformNotification({
      userId: ctx.user.id,
      recipientEmail: ctx.user.email,
      eventType: 'application_submitted',
      subject: 'Your My Rose Profile Application Has Been Submitted',
      bodyText:
        'Your application has been submitted successfully. Our team will review your information and notify you once a decision has been made.',
      actionUrl: `${req.nextUrl.origin}/member/status`,
    });

    await sendPlatformNotification({
      recipientEmail: settings.adminEmail,
      eventType: 'application_submitted',
      subject: `New My Rose Member Application Pending Review: ${sanitizeText(body.nickname, 60)}`,
      bodyText: `Member ${ctx.user.email} (${generalLocationVal}) has submitted her profile application for administrator review.`,
      actionUrl: `${req.nextUrl.origin}/admin/applications`,
    });

    await flushToSupabase([
      'users',
      'member_profiles',
      'private_member_details',
      'profile_applications',
      'member_photos',
      'notifications',
    ]);

    return NextResponse.json({
      ok: true,
      status: 'pending_review',
      lastSavedAt: nowIso,
      message:
        'Your application has been submitted successfully. Our team will review your information and notify you once a decision has been made.',
    });
  }

  await flushToSupabase([
    'users',
    'member_profiles',
    'private_member_details',
    'profile_applications',
    'member_photos',
  ]);

  return NextResponse.json({
    ok: true,
    status: nextAppStatus,
    lastSavedAt: nowIso,
    message: isAlreadyApproved
      ? 'Your approved profile changes have been saved and published immediately.'
      : 'Your application progress has been saved.',
  });
}

function safeParseArr(raw: unknown): string[] {
  try {
    const arr = JSON.parse(String(raw || '[]'));
    return Array.isArray(arr) ? arr.map(String) : [];
  } catch {
    return [];
  }
}
