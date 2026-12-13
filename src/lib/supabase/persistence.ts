import 'server-only';
import { getDb, repairApprovedProfilesIntegrity } from '@/lib/db';
import { getSupabaseServiceClient, isSupabaseAdminConfigured } from '@/lib/supabase/server';

export const SUPABASE_MEDIA_BUCKET = 'myrose-media';

export const SYNCED_TABLES = [
  { name: 'users', pk: 'id' },
  { name: 'admin_users', pk: 'id' },
  { name: 'verification_codes', pk: 'id' },
  { name: 'approved_emails', pk: 'id' },
  { name: 'member_profiles', pk: 'id' },
  { name: 'private_member_details', pk: 'id' },
  { name: 'profile_applications', pk: 'id' },
  { name: 'profile_change_requests', pk: 'id' },
  { name: 'member_photos', pk: 'id' },
  { name: 'payments', pk: 'id' },
  { name: 'memberships', pk: 'id' },
  { name: 'rose_bookings', pk: 'id' },
  { name: 'platform_settings', pk: 'key' },
  { name: 'reports', pk: 'id' },
  { name: 'user_blocks', pk: 'id' },
  { name: 'agent_support_messages', pk: 'id' },
  { name: 'notifications', pk: 'id' },
  { name: 'audit_logs', pk: 'id' },
] as const;

export type SyncTableName = (typeof SYNCED_TABLES)[number]['name'];

const TABLE_COLUMNS: Record<SyncTableName, readonly string[]> = {
  users: [
    'id',
    'email',
    'password_hash',
    'full_name',
    'role',
    'gender',
    'date_of_birth',
    'preferred_location',
    'email_verified',
    'age_verified',
    'age_verified_at',
    'is_active',
    'created_at',
    'updated_at',
  ],
  admin_users: ['id', 'user_id', 'role_level', 'is_active', 'created_at'],
  verification_codes: [
    'id',
    'email',
    'purpose',
    'code',
    'magic_token',
    'expires_at',
    'used_at',
    'created_at',
  ],
  approved_emails: [
    'id',
    'email',
    'notes',
    'status',
    'added_by',
    'used_by_user_id',
    'used_at',
    'created_at',
  ],
  member_profiles: [
    'id',
    'user_id',
    'nickname',
    'age',
    'general_location',
    'state',
    'lga',
    'price_tag_ngn',
    'short_time_price_ngn',
    'overnight_price_ngn',
    'availability_status',
    'booked_hours',
    'booked_at',
    'booked_until',
    'views_count',
    'short_bio',
    'about_me',
    'interests_json',
    'hobbies_json',
    'personality',
    'connection_preference',
    'languages_json',
    'primary_photo_url',
    'is_verified',
    'status',
    'approved_at',
    'created_at',
    'updated_at',
  ],
  private_member_details: [
    'id',
    'user_id',
    'legal_first_name',
    'legal_last_name',
    'date_of_birth',
    'residential_address',
    'phone_number',
    'emergency_contact_name',
    'emergency_contact_phone',
    'emergency_contact_relationship',
    'id_document_type',
    'id_document_storage_path',
    'consent_accurate_info',
    'consent_age_18',
    'consent_profile_review',
    'consent_display_photos',
    'consent_display_public_info',
    'consent_terms_privacy',
    'consented_at',
    'updated_at',
  ],
  profile_applications: [
    'id',
    'user_id',
    'profile_id',
    'status',
    'draft_json',
    'admin_notes',
    'correction_notes',
    'reviewed_by',
    'submitted_at',
    'reviewed_at',
    'last_saved_at',
    'created_at',
    'updated_at',
  ],
  profile_change_requests: [
    'id',
    'user_id',
    'profile_id',
    'changes_json',
    'summary_text',
    'status',
    'admin_notes',
    'submitted_at',
    'reviewed_at',
    'reviewed_by',
  ],
  member_photos: [
    'id',
    'user_id',
    'profile_id',
    'photo_url',
    'poster_url',
    'media_type',
    'file_size_bytes',
    'is_primary',
    'approval_status',
    'display_order',
    'created_at',
  ],
  payments: [
    'id',
    'user_id',
    'reference',
    'amount_ngn',
    'amount_kobo',
    'currency',
    'channel',
    'provider',
    'status',
    'gateway_settled',
    'paystack_response_json',
    'verified_at',
    'created_at',
  ],
  memberships: [
    'id',
    'user_id',
    'payment_id',
    'starts_at',
    'expires_at',
    'duration_hours',
    'capture_strikes',
    'status',
    'created_at',
  ],
  rose_bookings: [
    'id',
    'booking_code',
    'customer_user_id',
    'customer_name',
    'customer_email',
    'customer_phone',
    'profile_id',
    'member_user_id',
    'rose_nickname',
    'booking_type',
    'booking_days',
    'meeting_city',
    'meeting_location_details',
    'preferred_date_time',
    'special_notes',
    'payment_option',
    'base_price_ngn',
    'surcharge_percent',
    'surcharge_ngn',
    'total_amount_ngn',
    'company_commission_ngn',
    'rose_earnings_ngn',
    'meetup_verification_code',
    'customer_satisfied',
    'meetup_verified_at',
    'payment_reference',
    'payment_status',
    'booking_status',
    'created_at',
    'updated_at',
  ],
  platform_settings: ['key', 'value', 'updated_by', 'updated_at'],
  reports: [
    'id',
    'reporter_user_id',
    'reported_profile_id',
    'category',
    'description',
    'status',
    'resolution_notes',
    'resolved_by',
    'created_at',
    'resolved_at',
  ],
  user_blocks: ['id', 'blocker_user_id', 'blocked_profile_id', 'created_at'],
  agent_support_messages: [
    'id',
    'user_id',
    'member_nickname',
    'member_email',
    'topic',
    'message',
    'agent_reply',
    'status',
    'created_at',
  ],
  notifications: [
    'id',
    'user_id',
    'recipient_email',
    'event_type',
    'subject',
    'body_text',
    'action_url',
    'otp_preview',
    'delivery_status',
    'is_read',
    'created_at',
  ],
  audit_logs: [
    'id',
    'admin_user_id',
    'action',
    'target_type',
    'target_id',
    'details_json',
    'ip_address',
    'created_at',
  ],
};

declare global {
  var __myrose_sb_booted__: boolean | undefined;
  var __myrose_sb_version__: number | undefined;
  var __myrose_sb_last_check__: number | undefined;
  var __myrose_sb_hydrating__: Promise<void> | undefined;
}

const CHECK_TTL_MS = 750;

function pickColumns(
  table: SyncTableName,
  row: Record<string, unknown>
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const col of TABLE_COLUMNS[table]) {
    const val = row[col];
    out[col] = val === undefined ? null : val;
  }
  return out;
}

async function bumpRemoteSyncVersion(): Promise<number> {
  const sb = getSupabaseServiceClient();
  if (!sb) return 0;
  const nextVer = Date.now();
  await sb.from('myrose_sync_meta').upsert(
    {
      id: 'global',
      version: nextVer,
      updated_at: new Date(nextVer).toISOString(),
    },
    { onConflict: 'id' }
  );
  global.__myrose_sb_version__ = nextVer;
  global.__myrose_sb_last_check__ = Date.now();
  global.__myrose_sb_booted__ = true;
  return nextVer;
}

export async function ensureSupabaseHydrated(force = false): Promise<void> {
  if (!isSupabaseAdminConfigured()) return;

  const now = Date.now();
  if (
    !force &&
    global.__myrose_sb_booted__ &&
    global.__myrose_sb_last_check__ &&
    now - global.__myrose_sb_last_check__ < CHECK_TTL_MS
  ) {
    return;
  }

  if (global.__myrose_sb_hydrating__) {
    await global.__myrose_sb_hydrating__;
    if (!force) return;
  }

  const run = async () => {
    const sb = getSupabaseServiceClient();
    if (!sb) return;

    const db = getDb(); // Ensure local SQLite schema & configured admins exist

    const { data: metaRow, error: metaErr } = await sb
      .from('myrose_sync_meta')
      .select('version')
      .eq('id', 'global')
      .maybeSingle();

    if (metaErr) {
      return;
    }

    const remoteVersion = Number(metaRow?.version || 1);
    global.__myrose_sb_last_check__ = Date.now();

    if (
      !force &&
      global.__myrose_sb_booted__ &&
      global.__myrose_sb_version__ === remoteVersion
    ) {
      return;
    }

    // Pull all synced tables in parallel from Supabase Postgres
    const fetched = await Promise.all(
      SYNCED_TABLES.map(async (t) => {
        const { data, error } = await sb.from(t.name).select('*').limit(5000);
        return {
          table: t.name,
          rows: (!error && Array.isArray(data) ? data : []) as Array<
            Record<string, unknown>
          >,
          hasError: Boolean(error),
        };
      })
    );

    if (fetched.some((f) => f.hasError)) {
      return;
    }

    const remoteUsers = fetched.find((f) => f.table === 'users')?.rows || [];
    const remoteProfiles = fetched.find((f) => f.table === 'member_profiles')?.rows || [];

    // First-ever boot on a brand-new Supabase database: seed initial admins & settings up to Supabase
    if (remoteUsers.length === 0) {
      await flushToSupabase(['users', 'admin_users', 'platform_settings'], {
        skipHydrateCheck: true,
      });
      global.__myrose_sb_booted__ = true;
      return;
    }

    // Apply authoritative Supabase rows into local SQLite atomically
    db.exec('PRAGMA foreign_keys = OFF;');
    db.exec('BEGIN IMMEDIATE;');
    try {
      for (let i = SYNCED_TABLES.length - 1; i >= 0; i--) {
        const tbl = SYNCED_TABLES[i].name;
        db.prepare(`DELETE FROM ${tbl}`).run();
      }

      for (const item of fetched) {
        if (item.rows.length === 0) continue;
        const cols = TABLE_COLUMNS[item.table];
        const placeholders = cols.map(() => '?').join(', ');
        const stmt = db.prepare(
          `INSERT OR REPLACE INTO ${item.table} (${cols.join(', ')}) VALUES (${placeholders})`
        );
        for (const r of item.rows) {
          const values = cols.map((c) => {
            const v = r[c];
            if (v === undefined || v === null) return null;
            if (typeof v === 'boolean') return v ? 1 : 0;
            return v as string | number;
          });
          stmt.run(...values);
        }
      }

      repairApprovedProfilesIntegrity(db);
      db.exec('COMMIT;');
    } catch (err) {
      try {
        db.exec('ROLLBACK;');
      } catch {}
      throw err;
    } finally {
      db.exec('PRAGMA foreign_keys = ON;');
    }

    global.__myrose_sb_version__ = remoteVersion;
    global.__myrose_sb_booted__ = true;
    global.__myrose_sb_last_check__ = Date.now();

    const localProfileCount = Number(
      (
        db.prepare(`SELECT COUNT(*) AS cnt FROM member_profiles`).get() as
          | { cnt: number }
          | undefined
      )?.cnt || 0
    );
    if (localProfileCount > remoteProfiles.length) {
      await flushToSupabase(
        [
          'users',
          'approved_emails',
          'member_profiles',
          'private_member_details',
          'profile_applications',
        ],
        { skipHydrateCheck: true }
      );
    }
  };

  global.__myrose_sb_hydrating__ = run().finally(() => {
    global.__myrose_sb_hydrating__ = undefined;
  });

  await global.__myrose_sb_hydrating__;
}

const PROFILE_DEPENDENT_TABLES = new Set<SyncTableName>([
  'member_photos',
  'profile_change_requests',
  'rose_bookings',
  'reports',
  'user_blocks',
]);

const USER_DEPENDENT_TABLES = new Set<SyncTableName>([
  'admin_users',
  'member_profiles',
  'private_member_details',
  'profile_applications',
  'profile_change_requests',
  'member_photos',
  'payments',
  'memberships',
  'rose_bookings',
  'user_blocks',
  'agent_support_messages',
]);

export async function flushToSupabase(
  tables?: SyncTableName[],
  opts?: { skipHydrateCheck?: boolean }
): Promise<void> {
  if (!isSupabaseAdminConfigured()) return;
  const sb = getSupabaseServiceClient();
  if (!sb) return;

  if (!opts?.skipHydrateCheck && !global.__myrose_sb_booted__) {
    // Do not overwrite remote data from an unbooted worker; merge safely first
    const { data: existingUsers } = await sb.from('users').select('id').limit(1);
    if (existingUsers && existingUsers.length > 0) {
      global.__myrose_sb_booted__ = true;
    }
  }

  const db = getDb();
  const requested = new Set<SyncTableName>(
    tables && tables.length > 0
      ? tables
      : SYNCED_TABLES.map((t) => t.name)
  );

  // Ensure parent FK tables are always included before child tables
  for (const tbl of Array.from(requested)) {
    if (PROFILE_DEPENDENT_TABLES.has(tbl)) {
      requested.add('member_profiles');
      requested.add('users');
    } else if (USER_DEPENDENT_TABLES.has(tbl)) {
      requested.add('users');
    }
  }

  const ordered = SYNCED_TABLES.filter((t) => requested.has(t.name));

  for (const tbl of ordered) {
    const localRows = db
      .prepare(`SELECT * FROM ${tbl.name}`)
      .all() as Array<Record<string, unknown>>;

    if (localRows.length === 0) continue;

    const payload = localRows.map((r) => pickColumns(tbl.name, r));
    const chunkSize = 200;
    for (let i = 0; i < payload.length; i += chunkSize) {
      const slice = payload.slice(i, i + chunkSize);
      const { error } = await sb
        .from(tbl.name)
        .upsert(slice, { onConflict: tbl.pk });

      if (error && tbl.name === 'users') {
        // Fallback row-by-row if an email natural key matched an existing remote user
        for (const single of slice) {
          await sb.from('users').upsert(single, { onConflict: 'email' });
        }
      } else if (error && tbl.name === 'approved_emails') {
        for (const single of slice) {
          await sb.from('approved_emails').upsert(single, { onConflict: 'email' });
        }
      }
    }
  }

  await bumpRemoteSyncVersion();
}

export async function deleteFromSupabase(
  table: SyncTableName,
  column: string,
  value: string | string[]
): Promise<void> {
  if (!isSupabaseAdminConfigured()) return;
  const sb = getSupabaseServiceClient();
  if (!sb) return;

  if (Array.isArray(value)) {
    if (value.length === 0) return;
    await sb.from(table).delete().in(column, value);
  } else {
    await sb.from(table).delete().eq(column, value);
  }

  await bumpRemoteSyncVersion();
}

export async function uploadToSupabaseMediaBucket(
  objectPath: string,
  buffer: Buffer,
  contentType: string
): Promise<boolean> {
  if (!isSupabaseAdminConfigured()) return false;
  const sb = getSupabaseServiceClient();
  if (!sb) return false;

  const { error } = await sb.storage
    .from(SUPABASE_MEDIA_BUCKET)
    .upload(objectPath, buffer, {
      contentType,
      upsert: true,
    });

  return !error;
}

export async function downloadFromSupabaseMediaBucket(
  objectPath: string
): Promise<Buffer | null> {
  if (!isSupabaseAdminConfigured()) return null;
  const sb = getSupabaseServiceClient();
  if (!sb) return null;

  const { data, error } = await sb.storage
    .from(SUPABASE_MEDIA_BUCKET)
    .download(objectPath);

  if (error || !data) return null;
  return Buffer.from(await data.arrayBuffer());
}

export async function deleteFromSupabaseMediaBucket(
  objectPaths: string[]
): Promise<void> {
  if (!isSupabaseAdminConfigured() || objectPaths.length === 0) return;
  const sb = getSupabaseServiceClient();
  if (!sb) return;

  await sb.storage.from(SUPABASE_MEDIA_BUCKET).remove(objectPaths);
}
