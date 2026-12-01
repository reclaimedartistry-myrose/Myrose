import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/auth';
import {
  getDb,
  getPrivateMemberDetailsForAdminOrSelf,
  recordAuditLog,
} from '@/lib/db';
import { sanitizeText } from '@/lib/security';
import { sendPlatformNotification } from '@/lib/email';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx.user || !ctx.isAdmin) {
    return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 });
  }

  const { id } = await context.params;
  const db = getDb();

  const appRow = db
    .prepare(
      `SELECT pa.*, u.email, u.full_name, u.is_active, u.created_at AS user_created_at
       FROM profile_applications pa
       JOIN users u ON u.id = pa.user_id
       WHERE pa.id = ? OR pa.profile_id = ? OR pa.user_id = ?
       LIMIT 1`
    )
    .get(id, id, id) as Record<string, unknown> | undefined;

  if (!appRow) {
    return NextResponse.json({ error: 'Application not found.' }, { status: 404 });
  }

  const userId = String(appRow.user_id);
  const profileRow = db
    .prepare(`SELECT * FROM member_profiles WHERE user_id = ? LIMIT 1`)
    .get(userId) as Record<string, unknown> | undefined;

  const privateDetails = getPrivateMemberDetailsForAdminOrSelf(userId);
  const photos = db
    .prepare(
      `SELECT id, photo_url, is_primary, approval_status, display_order, created_at
       FROM member_photos
       WHERE user_id = ?
       ORDER BY is_primary DESC, display_order ASC`
    )
    .all(userId);

  recordAuditLog(ctx.user.id, 'inspect_member_application', 'profile_applications', String(appRow.id), {
    memberEmail: appRow.email,
  });

  return NextResponse.json({
    application: appRow,
    profile: profileRow,
    privateDetails,
    photos,
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx.user || !ctx.isAdmin) {
    return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 });
  }

  const { id } = await context.params;
  const body = (await req.json()) as {
    action:
      | 'approve'
      | 'reject'
      | 'request_corrections'
      | 'suspend'
      | 'reactivate'
      | 'remove_photo'
      | 'approve_photo'
      | 'edit_profile';
    notes?: string;
    photoId?: string;
    profileUpdates?: {
      nickname?: string;
      generalLocation?: string;
      state?: string;
      lga?: string;
      shortBio?: string;
      aboutMe?: string;
      personality?: string;
      connectionPreference?: string;
    };
  };

  const db = getDb();
  const nowIso = new Date().toISOString();

  const appRow = db
    .prepare(
      `SELECT pa.*, u.email, u.full_name, mp.status AS current_profile_status
       FROM profile_applications pa
       JOIN users u ON u.id = pa.user_id
       LEFT JOIN member_profiles mp ON mp.id = pa.profile_id
       WHERE pa.id = ? OR pa.profile_id = ? OR pa.user_id = ?
       LIMIT 1`
    )
    .get(id, id, id) as Record<string, unknown> | undefined;

  if (!appRow) {
    return NextResponse.json({ error: 'Member record not found.' }, { status: 404 });
  }

  const appId = String(appRow.id);
  const userId = String(appRow.user_id);
  const profileId = String(appRow.profile_id);
  const memberEmail = String(appRow.email);
  const memberName = String(appRow.full_name);
  const notes = sanitizeText(body.notes, 1000);

  if (body.action === 'approve') {
    if (
      String(appRow.status) === 'approved' ||
      String(appRow.current_profile_status) === 'approved'
    ) {
      return NextResponse.json(
        {
          error:
            'This account is already approved and published. Manage it under Profile Management instead.',
        },
        { status: 400 }
      );
    }

    db.prepare(
      `UPDATE profile_applications
       SET status = 'approved', admin_notes = ?, correction_notes = NULL, reviewed_by = ?, reviewed_at = ?, updated_at = ?
       WHERE id = ?`
    ).run(notes || 'Approved by administrator.', ctx.user.id, nowIso, nowIso, appId);

    db.prepare(
      `UPDATE member_profiles
       SET status = 'approved', is_verified = 1, approved_at = ?, updated_at = ?
       WHERE id = ?`
    ).run(nowIso, nowIso, profileId);

    db.prepare(
      `UPDATE member_photos SET approval_status = 'approved' WHERE user_id = ? AND approval_status = 'pending'`
    ).run(userId);

    recordAuditLog(ctx.user.id, 'approve_application', 'profile_applications', appId, {
      memberEmail,
      notes,
    });

    await sendPlatformNotification({
      userId,
      recipientEmail: memberEmail,
      eventType: 'application_approved',
      subject: 'Congratulations — Your My Rose Profile Has Been Approved',
      bodyText: `Hello ${memberName},\n\nYour My Rose profile application has been reviewed and approved. Your public profile is now visible to verified daily membership holders.`,
      actionUrl: `${req.nextUrl.origin}/member/dashboard`,
    });

    return NextResponse.json({
      ok: true,
      status: 'approved',
      message: 'Account approved successfully! Profile is now published and removed from the approval queue.',
    });
  }

  if (body.action === 'reject') {
    db.prepare(
      `UPDATE profile_applications
       SET status = 'rejected', admin_notes = ?, reviewed_by = ?, reviewed_at = ?, updated_at = ?
       WHERE id = ?`
    ).run(notes || 'Application declined.', ctx.user.id, nowIso, nowIso, appId);

    db.prepare(`UPDATE member_profiles SET status = 'rejected', updated_at = ? WHERE id = ?`).run(
      nowIso,
      profileId
    );

    recordAuditLog(ctx.user.id, 'reject_application', 'profile_applications', appId, {
      memberEmail,
      notes,
    });

    await sendPlatformNotification({
      userId,
      recipientEmail: memberEmail,
      eventType: 'application_rejected',
      subject: 'Update Regarding Your My Rose Application',
      bodyText: `Hello ${memberName},\n\nFollowing administrator review, your My Rose profile application could not be approved at this time.${notes ? `\n\nReviewer Note: ${notes}` : ''}`,
      actionUrl: `${req.nextUrl.origin}/member/status`,
    });

    return NextResponse.json({ ok: true, status: 'rejected' });
  }

  if (body.action === 'request_corrections') {
    if (!notes) {
      return NextResponse.json(
        { error: 'Please specify the correction instructions for the member.' },
        { status: 400 }
      );
    }

    db.prepare(
      `UPDATE profile_applications
       SET status = 'corrections_requested', correction_notes = ?, reviewed_by = ?, reviewed_at = ?, updated_at = ?
       WHERE id = ?`
    ).run(notes, ctx.user.id, nowIso, nowIso, appId);

    db.prepare(`UPDATE member_profiles SET status = 'draft', updated_at = ? WHERE id = ?`).run(
      nowIso,
      profileId
    );

    recordAuditLog(ctx.user.id, 'request_corrections', 'profile_applications', appId, {
      memberEmail,
      notes,
    });

    await sendPlatformNotification({
      userId,
      recipientEmail: memberEmail,
      eventType: 'corrections_requested',
      subject: 'Action Required: Corrections Requested on Your My Rose Application',
      bodyText: `Hello ${memberName},\n\nOur review team has requested the following adjustments before approving your profile:\n\n"${notes}"\n\nPlease sign in to update and resubmit your application.`,
      actionUrl: `${req.nextUrl.origin}/member/application`,
    });

    return NextResponse.json({ ok: true, status: 'corrections_requested' });
  }

  if (body.action === 'suspend') {
    db.prepare(
      `UPDATE profile_applications SET status = 'suspended', admin_notes = ?, updated_at = ? WHERE id = ?`
    ).run(notes || 'Profile suspended by administrator.', nowIso, appId);

    db.prepare(`UPDATE member_profiles SET status = 'suspended', updated_at = ? WHERE id = ?`).run(
      nowIso,
      profileId
    );

    recordAuditLog(ctx.user.id, 'suspend_profile', 'member_profiles', profileId, {
      memberEmail,
      notes,
    });

    await sendPlatformNotification({
      userId,
      recipientEmail: memberEmail,
      eventType: 'profile_suspended',
      subject: 'Notice: Your My Rose Profile Has Been Suspended',
      bodyText: `Hello ${memberName},\n\nYour My Rose public profile has been temporarily suspended from discovery.${notes ? `\n\nReason: ${notes}` : ''}\n\nPlease contact the administrator if you require assistance.`,
      actionUrl: `${req.nextUrl.origin}/contact`,
    });

    return NextResponse.json({ ok: true, status: 'suspended' });
  }

  if (body.action === 'reactivate') {
    db.prepare(
      `UPDATE profile_applications SET status = 'approved', updated_at = ? WHERE id = ?`
    ).run(nowIso, appId);
    db.prepare(
      `UPDATE member_profiles SET status = 'approved', approved_at = COALESCE(approved_at, ?), updated_at = ? WHERE id = ?`
    ).run(nowIso, nowIso, profileId);

    recordAuditLog(ctx.user.id, 'reactivate_profile', 'member_profiles', profileId, {
      memberEmail,
    });

    await sendPlatformNotification({
      userId,
      recipientEmail: memberEmail,
      eventType: 'profile_reactivated',
      subject: 'Your My Rose Profile Has Been Reactivated',
      bodyText: `Hello ${memberName},\n\nYour My Rose profile has been reactivated and restored to public discovery.`,
      actionUrl: `${req.nextUrl.origin}/member/dashboard`,
    });

    return NextResponse.json({ ok: true, status: 'approved' });
  }

  if (body.action === 'remove_photo' && body.photoId) {
    db.prepare(
      `UPDATE member_photos SET approval_status = 'rejected' WHERE id = ? AND user_id = ?`
    ).run(body.photoId, userId);

    // Ensure primary_photo_url points to a valid approved photo if available
    const nextPhoto = db
      .prepare(
        `SELECT photo_url FROM member_photos
         WHERE user_id = ? AND approval_status != 'rejected'
         ORDER BY is_primary DESC, display_order ASC LIMIT 1`
      )
      .get(userId) as { photo_url: string } | undefined;

    if (nextPhoto) {
      db.prepare(`UPDATE member_profiles SET primary_photo_url = ? WHERE id = ?`).run(
        nextPhoto.photo_url,
        profileId
      );
    }

    recordAuditLog(ctx.user.id, 'remove_inappropriate_photo', 'member_photos', body.photoId, {
      memberEmail,
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === 'approve_photo' && body.photoId) {
    db.prepare(
      `UPDATE member_photos SET approval_status = 'approved' WHERE id = ? AND user_id = ?`
    ).run(body.photoId, userId);
    recordAuditLog(ctx.user.id, 'approve_photo', 'member_photos', body.photoId, { memberEmail });
    return NextResponse.json({ ok: true });
  }

  if (body.action === 'edit_profile' && body.profileUpdates) {
    const u = body.profileUpdates;
    db.prepare(
      `UPDATE member_profiles
       SET nickname = COALESCE(?, nickname),
           general_location = COALESCE(?, general_location),
           state = COALESCE(?, state),
           lga = COALESCE(?, lga),
           short_bio = COALESCE(?, short_bio),
           about_me = COALESCE(?, about_me),
           personality = COALESCE(?, personality),
           connection_preference = COALESCE(?, connection_preference),
           updated_at = ?
       WHERE id = ?`
    ).run(
      u.nickname ? sanitizeText(u.nickname, 60) : null,
      u.generalLocation ? sanitizeText(u.generalLocation, 120) : null,
      u.state ? sanitizeText(u.state, 60) : null,
      u.lga ? sanitizeText(u.lga, 80) : null,
      u.shortBio ? sanitizeText(u.shortBio, 300) : null,
      u.aboutMe ? sanitizeText(u.aboutMe, 2500) : null,
      u.personality ? sanitizeText(u.personality, 600) : null,
      u.connectionPreference ? sanitizeText(u.connectionPreference, 200) : null,
      nowIso,
      profileId
    );

    recordAuditLog(ctx.user.id, 'admin_edit_profile', 'member_profiles', profileId, u);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Unsupported administrator action.' }, { status: 400 });
}
