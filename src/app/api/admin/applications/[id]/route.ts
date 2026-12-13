import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/auth';
import { deleteAndRevokeRoseMember } from '@/lib/admin-member-deletion';
import {
  getDb,
  getPendingProfileChangeRequest,
  getPrivateMemberDetailsForAdminOrSelf,
  recordAuditLog,
  repairApprovedProfilesIntegrity,
} from '@/lib/db';
import { clampOvernightPrice, clampShortTimePrice } from '@/lib/booking-pricing';
import { sanitizeText } from '@/lib/security';
import { sendPlatformNotification } from '@/lib/email';
import {
  deleteFromSupabase,
  flushToSupabase,
} from '@/lib/supabase/persistence';

async function syncAdminProfileChanges() {
  await flushToSupabase([
    'users',
    'member_profiles',
    'private_member_details',
    'profile_applications',
    'profile_change_requests',
    'member_photos',
    'notifications',
    'audit_logs',
  ]);
}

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
      | 'delete_and_revoke'
      | 'request_corrections'
      | 'suspend'
      | 'reactivate'
      | 'remove_photo'
      | 'approve_photo'
      | 'edit_profile'
      | 'approve_changes'
      | 'reject_changes';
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

  if (body.action === 'delete_and_revoke') {
    try {
      const removed = await deleteAndRevokeRoseMember({
        targetIdOrEmail: id,
        adminUserId: ctx.user.id,
        reason: sanitizeText(body.notes, 500) || 'Application rejected and access revoked',
      });
      return NextResponse.json({
        ok: true,
        deleted: true,
        status: 'revoked',
        email: removed.email,
        nickname: removed.nickname,
        message: `${removed.nickname} (${removed.email}) has been permanently deleted and her access has been revoked.`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to delete member.';
      return NextResponse.json({ error: msg }, { status: 400 });
    }
  }

  const db = getDb();
  const nowIso = new Date().toISOString();

  const appRow = db
    .prepare(
      `SELECT pa.*, u.email, u.full_name, COALESCE(pa.profile_id, mp.id) AS resolved_profile_id, mp.status AS current_profile_status
       FROM profile_applications pa
       JOIN users u ON u.id = pa.user_id
       LEFT JOIN member_profiles mp ON mp.user_id = pa.user_id
       WHERE pa.id = ? OR pa.profile_id = ? OR mp.id = ? OR pa.user_id = ?
       LIMIT 1`
    )
    .get(id, id, id, id) as Record<string, unknown> | undefined;

  if (!appRow) {
    return NextResponse.json({ error: 'Member record not found.' }, { status: 404 });
  }

  const appId = String(appRow.id);
  const userId = String(appRow.user_id);
  const profileId = String(appRow.resolved_profile_id || appRow.profile_id);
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

    db.prepare(`UPDATE users SET is_active = 1, updated_at = ? WHERE id = ?`).run(nowIso, userId);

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

    await syncAdminProfileChanges();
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

    await syncAdminProfileChanges();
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

    await syncAdminProfileChanges();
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

    await syncAdminProfileChanges();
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

    await syncAdminProfileChanges();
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
    await syncAdminProfileChanges();
    return NextResponse.json({ ok: true });
  }

  if (body.action === 'approve_photo' && body.photoId) {
    db.prepare(
      `UPDATE member_photos SET approval_status = 'approved' WHERE id = ? AND user_id = ?`
    ).run(body.photoId, userId);
    recordAuditLog(ctx.user.id, 'approve_photo', 'member_photos', body.photoId, { memberEmail });
    await syncAdminProfileChanges();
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
    await syncAdminProfileChanges();
    return NextResponse.json({ ok: true });
  }

  if (body.action === 'approve_changes') {
    const pendingReq = getPendingProfileChangeRequest(userId, db);
    const ch = pendingReq?.changes || {};
    const deletedPhotoIds: string[] = [];

    if (ch.removePhotoIds && ch.removePhotoIds.length > 0) {
      for (const remId of ch.removePhotoIds) {
        const approvedImgCount = (
          db
            .prepare(
              `SELECT COUNT(*) AS cnt FROM member_photos WHERE user_id = ? AND media_type = 'image' AND id != ?`
            )
            .get(userId, remId) as { cnt: number }
        ).cnt;
        if (approvedImgCount >= 1) {
          db.prepare(`DELETE FROM member_photos WHERE id = ? AND user_id = ?`).run(remId, userId);
          deletedPhotoIds.push(remId);
        }
      }
    }

    // Approve all newly uploaded pending photos & videos for this Rose
    db.prepare(
      `UPDATE member_photos SET approval_status = 'approved' WHERE user_id = ? AND approval_status = 'pending'`
    ).run(userId);

    if (ch.requestedPrimaryPhotoId || ch.requestedPrimaryPhotoUrl) {
      const targetPrimary = db
        .prepare(
          `SELECT id, photo_url FROM member_photos
           WHERE user_id = ? AND media_type = 'image' AND approval_status = 'approved'
             AND (id = ? OR photo_url = ?)
           LIMIT 1`
        )
        .get(userId, ch.requestedPrimaryPhotoId || '', ch.requestedPrimaryPhotoUrl || '') as
        | { id: string; photo_url: string }
        | undefined;

      if (targetPrimary) {
        db.prepare(`UPDATE member_photos SET is_primary = 0 WHERE user_id = ?`).run(userId);
        db.prepare(`UPDATE member_photos SET is_primary = 1 WHERE id = ?`).run(targetPrimary.id);
        db.prepare(`UPDATE member_profiles SET primary_photo_url = ? WHERE id = ?`).run(
          targetPrimary.photo_url,
          profileId
        );
      }
    }

    const nextShort =
      ch.shortTimePriceNgn !== undefined ? clampShortTimePrice(ch.shortTimePriceNgn) : null;
    const nextOvernight =
      ch.overnightPriceNgn !== undefined ? clampOvernightPrice(ch.overnightPriceNgn) : null;

    db.prepare(
      `UPDATE member_profiles
       SET nickname = COALESCE(?, nickname),
           age = COALESCE(?, age),
           general_location = COALESCE(?, general_location),
           state = COALESCE(?, state),
           lga = COALESCE(?, lga),
           price_tag_ngn = COALESCE(?, price_tag_ngn),
           short_time_price_ngn = COALESCE(?, short_time_price_ngn),
           overnight_price_ngn = COALESCE(?, overnight_price_ngn),
           short_bio = COALESCE(?, short_bio),
           about_me = COALESCE(?, about_me),
           interests_json = COALESCE(?, interests_json),
           hobbies_json = COALESCE(?, hobbies_json),
           personality = COALESCE(?, personality),
           connection_preference = COALESCE(?, connection_preference),
           languages_json = COALESCE(?, languages_json),
           status = 'approved',
           is_verified = 1,
           updated_at = ?
       WHERE id = ?`
    ).run(
      ch.nickname ? sanitizeText(ch.nickname, 60) : null,
      ch.age && ch.age >= 18 ? Number(ch.age) : null,
      ch.generalLocation ? sanitizeText(ch.generalLocation, 120) : null,
      ch.state ? sanitizeText(ch.state, 60) : null,
      ch.lga ? sanitizeText(ch.lga, 80) : null,
      nextShort,
      nextShort,
      nextOvernight,
      ch.shortBio !== undefined ? sanitizeText(ch.shortBio, 300) : null,
      ch.aboutMe !== undefined ? sanitizeText(ch.aboutMe, 2500) : null,
      ch.interests ? JSON.stringify(ch.interests) : null,
      ch.hobbies ? JSON.stringify(ch.hobbies) : null,
      ch.personality !== undefined ? sanitizeText(ch.personality, 600) : null,
      ch.connectionPreference !== undefined ? sanitizeText(ch.connectionPreference, 200) : null,
      ch.languages ? JSON.stringify(ch.languages) : null,
      nowIso,
      profileId
    );

    if (
      ch.legalFirstName ||
      ch.legalLastName ||
      ch.dateOfBirth ||
      ch.residentialAddress ||
      ch.phoneNumber ||
      ch.emergencyContactName ||
      ch.emergencyContactPhone
    ) {
      db.prepare(
        `UPDATE private_member_details
         SET legal_first_name = COALESCE(?, legal_first_name),
             legal_last_name = COALESCE(?, legal_last_name),
             date_of_birth = COALESCE(?, date_of_birth),
             residential_address = COALESCE(?, residential_address),
             phone_number = COALESCE(?, phone_number),
             emergency_contact_name = COALESCE(?, emergency_contact_name),
             emergency_contact_phone = COALESCE(?, emergency_contact_phone),
             emergency_contact_relationship = COALESCE(?, emergency_contact_relationship),
             id_document_type = COALESCE(?, id_document_type),
             updated_at = ?
         WHERE user_id = ?`
      ).run(
        ch.legalFirstName ? sanitizeText(ch.legalFirstName, 80) : null,
        ch.legalLastName ? sanitizeText(ch.legalLastName, 80) : null,
        ch.dateOfBirth ? sanitizeText(ch.dateOfBirth, 20) : null,
        ch.residentialAddress ? sanitizeText(ch.residentialAddress, 300) : null,
        ch.phoneNumber ? sanitizeText(ch.phoneNumber, 40) : null,
        ch.emergencyContactName ? sanitizeText(ch.emergencyContactName, 120) : null,
        ch.emergencyContactPhone ? sanitizeText(ch.emergencyContactPhone, 40) : null,
        ch.emergencyContactRelationship ? sanitizeText(ch.emergencyContactRelationship, 60) : null,
        ch.idDocumentType ? sanitizeText(ch.idDocumentType, 80) : null,
        nowIso,
        userId
      );
    }

    db.prepare(
      `UPDATE profile_change_requests
       SET status = 'approved',
           admin_notes = ?,
           reviewed_at = ?,
           reviewed_by = ?
       WHERE user_id = ? AND status = 'pending'`
    ).run(notes || 'Profile changes approved.', nowIso, ctx.user.id, userId);

    repairApprovedProfilesIntegrity(db);

    recordAuditLog(ctx.user.id, 'approve_profile_changes', 'member_profiles', profileId, {
      memberEmail,
      summary: pendingReq?.summaryText || 'Approved pending media/profile updates',
    });

    await sendPlatformNotification({
      userId,
      recipientEmail: memberEmail,
      eventType: 'application_approved',
      subject: 'Your My Rose Profile Changes Have Been Approved',
      bodyText: `Hello ${memberName},\n\nThe Administrator has reviewed and approved your requested profile updates. Your changes are now live.`,
      actionUrl: `${req.nextUrl.origin}/member/dashboard`,
    });

    if (deletedPhotoIds.length > 0) {
      await deleteFromSupabase('member_photos', 'id', deletedPhotoIds);
    }
    await syncAdminProfileChanges();

    return NextResponse.json({
      ok: true,
      message: 'Requested profile changes approved and published live!',
    });
  }

  if (body.action === 'reject_changes') {
    const pendingPhotoIds = (
      db
        .prepare(
          `SELECT id FROM member_photos WHERE user_id = ? AND approval_status = 'pending'`
        )
        .all(userId) as Array<{ id: string }>
    ).map((r) => r.id);

    db.prepare(`DELETE FROM member_photos WHERE user_id = ? AND approval_status = 'pending'`).run(
      userId
    );

    db.prepare(
      `UPDATE profile_change_requests
       SET status = 'rejected',
           admin_notes = ?,
           reviewed_at = ?,
           reviewed_by = ?
       WHERE user_id = ? AND status = 'pending'`
    ).run(notes || 'Requested profile changes declined.', nowIso, ctx.user.id, userId);

    repairApprovedProfilesIntegrity(db);

    recordAuditLog(ctx.user.id, 'reject_profile_changes', 'member_profiles', profileId, {
      memberEmail,
      notes,
    });

    await sendPlatformNotification({
      userId,
      recipientEmail: memberEmail,
      eventType: 'corrections_requested',
      subject: 'Update Regarding Your Requested My Rose Profile Changes',
      bodyText: `Hello ${memberName},\n\nYour requested profile changes were not approved at this time.${
        notes ? `\n\nAdministrator Note: ${notes}` : ''
      }\n\nYour previously approved profile remains live.`,
      actionUrl: `${req.nextUrl.origin}/member/dashboard`,
    });

    if (pendingPhotoIds.length > 0) {
      await deleteFromSupabase('member_photos', 'id', pendingPhotoIds);
    }
    await syncAdminProfileChanges();

    return NextResponse.json({
      ok: true,
      message: 'Requested profile changes declined; live approved profile kept intact.',
    });
  }

  return NextResponse.json({ error: 'Unsupported administrator action.' }, { status: 400 });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx.user || !ctx.isAdmin) {
    return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 });
  }

  const { id } = await context.params;
  const reason = sanitizeText(req.nextUrl.searchParams.get('reason'), 500);

  try {
    const removed = await deleteAndRevokeRoseMember({
      targetIdOrEmail: id,
      adminUserId: ctx.user.id,
      reason: reason || 'Deleted and access revoked by administrator',
    });
    return NextResponse.json({
      ok: true,
      deleted: true,
      email: removed.email,
      nickname: removed.nickname,
      message: `${removed.nickname} (${removed.email}) has been permanently deleted and her access has been revoked.`,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to delete member.';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
