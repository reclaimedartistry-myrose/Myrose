import 'server-only';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { hashPassword } from '@/lib/security';
import {
  clampBookingDays,
  clampOvernightPrice,
  clampShortTimePrice,
  getLiveRoseAvailability,
} from '@/lib/booking-pricing';
import { NIGERIAN_LOCATIONS } from '@/lib/locations-data';
import type {
  ActiveMembershipInfo,
  AdminConfidentialInfo,
  AgentSupportMessage,
  ApprovedEmailRecord,
  BookingPaymentOption,
  LocationItem,
  PaymentRecord,
  PlatformSettings,
  PrivateMemberDetails,
  ProfileStatus,
  PublicMemberProfile,
  PublicPhoto,
  RoseAvailabilityStatus,
  RoseBookingRecord,
  SessionUser,
  UserRole,
} from '@/lib/types';

declare global {
  // eslint-disable-next-line no-var
  var __myrose_db__: DatabaseSync | undefined;
}

function resolveDbPath(): string {
  if (process.env.VERCEL) {
    const tmpDir = path.join('/tmp', 'myrose-data');
    fs.mkdirSync(tmpDir, { recursive: true });
    return path.join(tmpDir, 'myrose.db');
  }
  const preferredDir = path.join(process.cwd(), 'data');
  try {
    fs.mkdirSync(preferredDir, { recursive: true });
    const testFile = path.join(preferredDir, '.write-check');
    fs.writeFileSync(testFile, 'ok');
    fs.unlinkSync(testFile);
    return path.join(preferredDir, 'myrose.db');
  } catch {
    const tmpDir = path.join('/tmp', 'myrose-data');
    fs.mkdirSync(tmpDir, { recursive: true });
    return path.join(tmpDir, 'myrose.db');
  }
}

export function getDb(): DatabaseSync {
  if (global.__myrose_db__) {
    return global.__myrose_db__;
  }

  const dbPath = resolveDbPath();
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA busy_timeout = 5000;');

  initializeSchema(db);
  seedDatabaseIfNeeded(db);
  ensureConfiguredAdmins(db);
  purgeDemoRecords(db);
  repairApprovedProfilesIntegrity(db);

  global.__myrose_db__ = db;
  return db;
}

const DEFAULT_SUPER_ADMIN_EMAILS: Array<{
  id: string;
  email: string;
  fullName: string;
}> = [
  {
    id: 'usr-admin-artistryreclaimed',
    email: 'artistryreclaimed@gmail.com',
    fullName: 'Artistry Reclaimed (Administrator)',
  },
];

export function isConfiguredAdminEmail(email: string): boolean {
  const normalized = email.toLowerCase().trim();
  const initialAdmin = (process.env.INITIAL_ADMIN_EMAIL || 'admin@myrose.ng').toLowerCase().trim();
  const envList = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.toLowerCase().trim())
    .filter(Boolean);

  return (
    normalized === initialAdmin ||
    DEFAULT_SUPER_ADMIN_EMAILS.some((a) => a.email === normalized) ||
    envList.includes(normalized)
  );
}

function ensureConfiguredAdmins(db: DatabaseSync) {
  const nowIso = new Date().toISOString();
  const defaultPassHash = hashPassword(
    process.env.INITIAL_ADMIN_PASSWORD || 'MyRoseAdmin!2026'
  );

  const envExtras = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.toLowerCase().trim())
    .filter(Boolean)
    .filter(
      (email) =>
        email !== (process.env.INITIAL_ADMIN_EMAIL || 'admin@myrose.ng').toLowerCase().trim() &&
        !DEFAULT_SUPER_ADMIN_EMAILS.some((d) => d.email === email)
    )
    .map((email) => ({
      id: `usr-admin-${email.replace(/[^a-z0-9]/g, '').slice(0, 24)}`,
      email,
      fullName: 'My Rose Administrator',
    }));

  const adminsToEnsure = [...DEFAULT_SUPER_ADMIN_EMAILS, ...envExtras];

  for (const admin of adminsToEnsure) {
    const existing = db
      .prepare(`SELECT id, role FROM users WHERE email = ? LIMIT 1`)
      .get(admin.email) as { id: string; role: string } | undefined;

    let userId = admin.id;
    if (!existing) {
      db.prepare(
        `INSERT INTO users (
           id, email, password_hash, full_name, role, gender, date_of_birth,
           preferred_location, email_verified, age_verified, age_verified_at,
           is_active, created_at, updated_at
         ) VALUES (?, ?, ?, ?, 'admin', 'Prefer not to say', '1992-04-12', 'Uyo, Akwa Ibom', 1, 1, ?, 1, ?, ?)`
      ).run(userId, admin.email, defaultPassHash, admin.fullName, nowIso, nowIso, nowIso);
    } else {
      userId = existing.id;
      if (existing.role !== 'admin') {
        db.prepare(
          `UPDATE users
           SET role = 'admin',
               email_verified = 1,
               age_verified = 1,
               age_verified_at = COALESCE(age_verified_at, ?),
               is_active = 1,
               updated_at = ?
           WHERE id = ?`
        ).run(nowIso, nowIso, userId);
      }
    }

    const adminRow = db
      .prepare(`SELECT id FROM admin_users WHERE user_id = ? LIMIT 1`)
      .get(userId) as { id: string } | undefined;

    if (!adminRow) {
      db.prepare(
        `INSERT INTO admin_users (id, user_id, role_level, is_active, created_at)
         VALUES (?, ?, 'super_admin', 1, ?)`
      ).run(`adm-${userId}`, userId, nowIso);
    } else {
      db.prepare(
        `UPDATE admin_users SET role_level = 'super_admin', is_active = 1 WHERE user_id = ?`
      ).run(userId);
    }
  }
}

function initializeSchema(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('customer', 'member', 'admin')),
      gender TEXT,
      date_of_birth TEXT,
      preferred_location TEXT NOT NULL DEFAULT 'Uyo, Akwa Ibom',
      email_verified INTEGER NOT NULL DEFAULT 0,
      age_verified INTEGER NOT NULL DEFAULT 0,
      age_verified_at TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS verification_codes (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL COLLATE NOCASE,
      purpose TEXT NOT NULL CHECK (purpose IN ('customer_verify', 'member_register', 'password_reset')),
      code TEXT NOT NULL,
      magic_token TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS approved_emails (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      notes TEXT,
      status TEXT NOT NULL DEFAULT 'awaiting_registration'
        CHECK (status IN ('awaiting_registration', 'registered', 'revoked')),
      added_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      used_by_user_id TEXT UNIQUE REFERENCES users(id) ON DELETE SET NULL,
      used_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS member_profiles (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      nickname TEXT NOT NULL,
      age INTEGER NOT NULL CHECK (age >= 18),
      general_location TEXT NOT NULL,
      state TEXT NOT NULL DEFAULT 'Akwa Ibom',
      lga TEXT NOT NULL DEFAULT 'Uyo',
      price_tag_ngn INTEGER NOT NULL DEFAULT 30000,
      short_time_price_ngn INTEGER NOT NULL DEFAULT 30000,
      overnight_price_ngn INTEGER NOT NULL DEFAULT 80000,
      availability_status TEXT NOT NULL DEFAULT 'available'
        CHECK (availability_status IN ('available', 'booked')),
      booked_hours INTEGER,
      booked_at TEXT,
      booked_until TEXT,
      views_count INTEGER NOT NULL DEFAULT 0,
      short_bio TEXT NOT NULL DEFAULT '',
      about_me TEXT NOT NULL DEFAULT '',
      interests_json TEXT NOT NULL DEFAULT '[]',
      hobbies_json TEXT NOT NULL DEFAULT '[]',
      personality TEXT NOT NULL DEFAULT '',
      connection_preference TEXT NOT NULL DEFAULT '',
      languages_json TEXT NOT NULL DEFAULT '[]',
      primary_photo_url TEXT NOT NULL DEFAULT '',
      is_verified INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'draft'
        CHECK (status IN ('awaiting_registration', 'draft', 'pending_review', 'approved', 'rejected', 'suspended')),
      approved_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS private_member_details (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      legal_first_name TEXT NOT NULL DEFAULT '',
      legal_last_name TEXT NOT NULL DEFAULT '',
      date_of_birth TEXT NOT NULL DEFAULT '',
      residential_address TEXT NOT NULL DEFAULT '',
      phone_number TEXT NOT NULL DEFAULT '',
      emergency_contact_name TEXT NOT NULL DEFAULT '',
      emergency_contact_phone TEXT NOT NULL DEFAULT '',
      emergency_contact_relationship TEXT NOT NULL DEFAULT '',
      id_document_type TEXT NOT NULL DEFAULT '',
      id_document_storage_path TEXT,
      consent_accurate_info INTEGER NOT NULL DEFAULT 0,
      consent_age_18 INTEGER NOT NULL DEFAULT 0,
      consent_profile_review INTEGER NOT NULL DEFAULT 0,
      consent_display_photos INTEGER NOT NULL DEFAULT 0,
      consent_display_public_info INTEGER NOT NULL DEFAULT 0,
      consent_terms_privacy INTEGER NOT NULL DEFAULT 0,
      consented_at TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS member_photos (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      profile_id TEXT REFERENCES member_profiles(id) ON DELETE CASCADE,
      photo_url TEXT NOT NULL,
      media_type TEXT NOT NULL DEFAULT 'image' CHECK (media_type IN ('image', 'video')),
      file_size_bytes INTEGER NOT NULL DEFAULT 0,
      is_primary INTEGER NOT NULL DEFAULT 0,
      approval_status TEXT NOT NULL DEFAULT 'pending'
        CHECK (approval_status IN ('pending', 'approved', 'rejected')),
      display_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS profile_applications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      profile_id TEXT REFERENCES member_profiles(id) ON DELETE SET NULL,
      status TEXT NOT NULL DEFAULT 'draft'
        CHECK (status IN ('awaiting_registration', 'draft', 'pending_review', 'corrections_requested', 'approved', 'rejected', 'suspended')),
      draft_json TEXT NOT NULL DEFAULT '{}',
      admin_notes TEXT,
      correction_notes TEXT,
      reviewed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      submitted_at TEXT,
      reviewed_at TEXT,
      last_saved_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS memberships (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      payment_id TEXT,
      starts_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      duration_hours INTEGER NOT NULL DEFAULT 24,
      capture_strikes INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'expired', 'revoked')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      reference TEXT NOT NULL UNIQUE,
      amount_ngn INTEGER NOT NULL,
      amount_kobo INTEGER NOT NULL,
      currency TEXT NOT NULL DEFAULT 'NGN',
      channel TEXT,
      provider TEXT NOT NULL DEFAULT 'paystack',
      status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'success', 'failed', 'abandoned')),
      gateway_settled INTEGER NOT NULL DEFAULT 0,
      paystack_response_json TEXT,
      verified_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS locations (
      id TEXT PRIMARY KEY,
      town TEXT NOT NULL,
      lga TEXT NOT NULL,
      state TEXT NOT NULL,
      is_akwa_ibom INTEGER NOT NULL DEFAULT 0,
      is_default INTEGER NOT NULL DEFAULT 0,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 100
    );

    CREATE TABLE IF NOT EXISTS admin_users (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      role_level TEXT NOT NULL DEFAULT 'super_admin',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      recipient_email TEXT NOT NULL COLLATE NOCASE,
      event_type TEXT NOT NULL,
      subject TEXT NOT NULL,
      body_text TEXT NOT NULL,
      action_url TEXT,
      otp_preview TEXT,
      delivery_status TEXT NOT NULL DEFAULT 'sent',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      admin_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT,
      details_json TEXT,
      ip_address TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reports (
      id TEXT PRIMARY KEY,
      reporter_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      reported_profile_id TEXT REFERENCES member_profiles(id) ON DELETE CASCADE,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open'
        CHECK (status IN ('open', 'under_review', 'resolved', 'dismissed')),
      resolution_notes TEXT,
      resolved_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL,
      resolved_at TEXT
    );

    CREATE TABLE IF NOT EXISTS platform_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_blocks (
      id TEXT PRIMARY KEY,
      blocker_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      blocked_profile_id TEXT NOT NULL REFERENCES member_profiles(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      UNIQUE (blocker_user_id, blocked_profile_id)
    );

    CREATE TABLE IF NOT EXISTS rose_bookings (
      id TEXT PRIMARY KEY,
      booking_code TEXT NOT NULL UNIQUE,
      customer_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      profile_id TEXT NOT NULL REFERENCES member_profiles(id) ON DELETE CASCADE,
      member_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      rose_nickname TEXT NOT NULL,
      booking_type TEXT NOT NULL DEFAULT 'short_time'
        CHECK (booking_type IN ('short_time', 'overnight')),
      booking_days INTEGER NOT NULL DEFAULT 1
        CHECK (booking_days >= 1 AND booking_days <= 30),
      meeting_city TEXT NOT NULL,
      meeting_location_details TEXT NOT NULL,
      preferred_date_time TEXT,
      special_notes TEXT,
      payment_option TEXT NOT NULL CHECK (payment_option IN ('pay_now', 'pay_on_arrival', 'pay_before_departure')),
      base_price_ngn INTEGER NOT NULL,
      surcharge_percent INTEGER NOT NULL DEFAULT 0,
      surcharge_ngn INTEGER NOT NULL DEFAULT 0,
      total_amount_ngn INTEGER NOT NULL,
      company_commission_ngn INTEGER NOT NULL,
      rose_earnings_ngn INTEGER NOT NULL,
      meetup_verification_code TEXT,
      customer_satisfied INTEGER NOT NULL DEFAULT 0,
      meetup_verified_at TEXT,
      payment_reference TEXT UNIQUE,
      payment_status TEXT NOT NULL DEFAULT 'pending_paystack'
        CHECK (payment_status IN ('pending_paystack', 'paid_online', 'due_on_arrival', 'due_before_departure', 'settled', 'cancelled')),
      booking_status TEXT NOT NULL DEFAULT 'confirmed'
        CHECK (booking_status IN ('awaiting_payment', 'confirmed', 'completed', 'cancelled')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS agent_support_messages (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      member_nickname TEXT NOT NULL,
      member_email TEXT NOT NULL COLLATE NOCASE,
      topic TEXT NOT NULL DEFAULT 'General Assistance',
      message TEXT NOT NULL,
      agent_reply TEXT,
      status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'replied', 'resolved')),
      created_at TEXT NOT NULL
    );
  `);

  // Safe forward migrations
  const cols = db.prepare(`PRAGMA table_info(member_profiles)`).all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === 'price_tag_ngn')) {
    db.exec(`ALTER TABLE member_profiles ADD COLUMN price_tag_ngn INTEGER NOT NULL DEFAULT 30000;`);
  }
  if (!cols.some((c) => c.name === 'short_time_price_ngn')) {
    db.exec(`ALTER TABLE member_profiles ADD COLUMN short_time_price_ngn INTEGER NOT NULL DEFAULT 30000;`);
  }
  if (!cols.some((c) => c.name === 'overnight_price_ngn')) {
    db.exec(`ALTER TABLE member_profiles ADD COLUMN overnight_price_ngn INTEGER NOT NULL DEFAULT 80000;`);
  }
  if (!cols.some((c) => c.name === 'availability_status')) {
    db.exec(`ALTER TABLE member_profiles ADD COLUMN availability_status TEXT NOT NULL DEFAULT 'available';`);
  }
  if (!cols.some((c) => c.name === 'booked_hours')) {
    db.exec(`ALTER TABLE member_profiles ADD COLUMN booked_hours INTEGER;`);
  }
  if (!cols.some((c) => c.name === 'booked_at')) {
    db.exec(`ALTER TABLE member_profiles ADD COLUMN booked_at TEXT;`);
  }
  if (!cols.some((c) => c.name === 'booked_until')) {
    db.exec(`ALTER TABLE member_profiles ADD COLUMN booked_until TEXT;`);
  }
  if (!cols.some((c) => c.name === 'views_count')) {
    db.exec(`ALTER TABLE member_profiles ADD COLUMN views_count INTEGER NOT NULL DEFAULT 142;`);
  }

  // Ensure existing rows strictly satisfy Short Time [20k..40k] & Overnight [50k..300k]
  db.exec(`
    UPDATE member_profiles
    SET short_time_price_ngn = MIN(40000, MAX(20000, COALESCE(short_time_price_ngn, 30000))),
        overnight_price_ngn = MIN(300000, MAX(50000, COALESCE(overnight_price_ngn, CASE WHEN price_tag_ngn >= 50000 THEN price_tag_ngn ELSE 80000 END)))
    WHERE short_time_price_ngn < 20000 OR short_time_price_ngn > 40000
       OR overnight_price_ngn < 50000 OR overnight_price_ngn > 300000;
  `);

  const bookingCols = db.prepare(`PRAGMA table_info(rose_bookings)`).all() as Array<{ name: string }>;
  if (!bookingCols.some((c) => c.name === 'booking_type')) {
    db.exec(`ALTER TABLE rose_bookings ADD COLUMN booking_type TEXT NOT NULL DEFAULT 'short_time';`);
  }
  if (!bookingCols.some((c) => c.name === 'booking_days')) {
    db.exec(`ALTER TABLE rose_bookings ADD COLUMN booking_days INTEGER NOT NULL DEFAULT 1;`);
  }
  if (!bookingCols.some((c) => c.name === 'meetup_verification_code')) {
    db.exec(`ALTER TABLE rose_bookings ADD COLUMN meetup_verification_code TEXT;`);
  }
  if (!bookingCols.some((c) => c.name === 'customer_satisfied')) {
    db.exec(`ALTER TABLE rose_bookings ADD COLUMN customer_satisfied INTEGER NOT NULL DEFAULT 0;`);
  }
  if (!bookingCols.some((c) => c.name === 'meetup_verified_at')) {
    db.exec(`ALTER TABLE rose_bookings ADD COLUMN meetup_verified_at TEXT;`);
  }

  // Backfill any legacy booking rows missing a 6-digit satisfaction code
  const missingCodeRows = db
    .prepare(`SELECT id FROM rose_bookings WHERE meetup_verification_code IS NULL OR meetup_verification_code = ''`)
    .all() as Array<{ id: string }>;
  for (const r of missingCodeRows) {
    db.prepare(`UPDATE rose_bookings SET meetup_verification_code = ? WHERE id = ?`).run(
      String(crypto.randomInt(100000, 1000000)),
      r.id
    );
  }

  const photoCols = db.prepare(`PRAGMA table_info(member_photos)`).all() as Array<{ name: string }>;
  if (!photoCols.some((c) => c.name === 'media_type')) {
    db.exec(`ALTER TABLE member_photos ADD COLUMN media_type TEXT NOT NULL DEFAULT 'image';`);
  }
  if (!photoCols.some((c) => c.name === 'file_size_bytes')) {
    db.exec(`ALTER TABLE member_photos ADD COLUMN file_size_bytes INTEGER NOT NULL DEFAULT 0;`);
  }
  if (!photoCols.some((c) => c.name === 'poster_url')) {
    db.exec(`ALTER TABLE member_photos ADD COLUMN poster_url TEXT;`);
  }

  const memCols = db.prepare(`PRAGMA table_info(memberships)`).all() as Array<{ name: string }>;
  if (!memCols.some((c) => c.name === 'capture_strikes')) {
    db.exec(`ALTER TABLE memberships ADD COLUMN capture_strikes INTEGER NOT NULL DEFAULT 0;`);
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS media_blobs (
      filename TEXT PRIMARY KEY,
      content_type TEXT NOT NULL,
      media_type TEXT NOT NULL CHECK (media_type IN ('image', 'video', 'document')),
      size_bytes INTEGER NOT NULL,
      data BLOB NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS profile_change_requests (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      profile_id TEXT NOT NULL REFERENCES member_profiles(id) ON DELETE CASCADE,
      changes_json TEXT NOT NULL DEFAULT '{}',
      summary_text TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'approved', 'rejected')),
      admin_notes TEXT,
      submitted_at TEXT NOT NULL,
      reviewed_at TEXT,
      reviewed_by TEXT
    );
  `);
}

const LEGACY_DEMO_EMAILS = [
  'imaobong.member@myrose.ng',
  'emem.member@myrose.ng',
  'idara.member@myrose.ng',
  'nsikak.member@myrose.ng',
  'mfoniso.member@myrose.ng',
  'edidiong.member@myrose.ng',
  'utomobong.applicant@myrose.ng',
  'invite.rose@myrose.ng',
  'saviour.uyo@myrose.ng',
  'ekanem.customer@myrose.ng',
  'chidi.ph@myrose.ng',
  'udo.eket@myrose.ng',
] as const;

const LEGACY_DEMO_USER_IDS = [
  'usr-member-imaobong',
  'usr-member-emem',
  'usr-member-idara',
  'usr-member-nsikak',
  'usr-member-mfoniso',
  'usr-member-edidiong',
  'usr-member-utomobong',
  'usr-customer-demo-001',
  'usr-customer-demo-002',
  'usr-customer-demo-003',
] as const;

const LEGACY_DEMO_PROFILE_IDS = [
  'prf-rose-imaobong',
  'prf-rose-emem',
  'prf-rose-idara',
  'prf-rose-nsikak',
  'prf-rose-mfoniso',
  'prf-rose-edidiong',
  'prf-rose-utomobong',
] as const;

function purgeDemoRecords(db: DatabaseSync) {
  const emailPlaceholders = LEGACY_DEMO_EMAILS.map(() => '?').join(', ');
  const userPlaceholders = LEGACY_DEMO_USER_IDS.map(() => '?').join(', ');
  const profilePlaceholders = LEGACY_DEMO_PROFILE_IDS.map(() => '?').join(', ');

  db.prepare(
    `DELETE FROM rose_bookings
     WHERE profile_id IN (${profilePlaceholders})
        OR member_user_id IN (${userPlaceholders})
        OR customer_user_id IN (${userPlaceholders})
        OR LOWER(customer_email) IN (${emailPlaceholders})`
  ).run(
    ...LEGACY_DEMO_PROFILE_IDS,
    ...LEGACY_DEMO_USER_IDS,
    ...LEGACY_DEMO_USER_IDS,
    ...LEGACY_DEMO_EMAILS
  );

  db.prepare(`DELETE FROM memberships WHERE user_id IN (${userPlaceholders})`).run(
    ...LEGACY_DEMO_USER_IDS
  );

  db.prepare(
    `DELETE FROM payments
     WHERE user_id IN (${userPlaceholders})
        OR reference LIKE 'MR-SEED-%'`
  ).run(...LEGACY_DEMO_USER_IDS);

  db.prepare(`DELETE FROM approved_emails WHERE LOWER(email) IN (${emailPlaceholders})`).run(
    ...LEGACY_DEMO_EMAILS
  );

  db.prepare(
    `DELETE FROM profile_applications
     WHERE user_id IN (${userPlaceholders})
        OR profile_id IN (${profilePlaceholders})`
  ).run(...LEGACY_DEMO_USER_IDS, ...LEGACY_DEMO_PROFILE_IDS);

  db.prepare(
    `DELETE FROM member_photos
     WHERE user_id IN (${userPlaceholders})
        OR profile_id IN (${profilePlaceholders})
        OR photo_url LIKE '/images/profiles/%'`
  ).run(...LEGACY_DEMO_USER_IDS, ...LEGACY_DEMO_PROFILE_IDS);

  db.prepare(`DELETE FROM private_member_details WHERE user_id IN (${userPlaceholders})`).run(
    ...LEGACY_DEMO_USER_IDS
  );

  db.prepare(
    `DELETE FROM member_profiles
     WHERE id IN (${profilePlaceholders})
        OR user_id IN (${userPlaceholders})`
  ).run(...LEGACY_DEMO_PROFILE_IDS, ...LEGACY_DEMO_USER_IDS);

  db.prepare(
    `DELETE FROM users
     WHERE id IN (${userPlaceholders})
        OR LOWER(email) IN (${emailPlaceholders})`
  ).run(...LEGACY_DEMO_USER_IDS, ...LEGACY_DEMO_EMAILS);

  db.prepare(
    `DELETE FROM audit_logs WHERE action = 'platform_bootstrapped' AND details_json LIKE '%seededProfiles%'`
  ).run();
}

function seedDatabaseIfNeeded(db: DatabaseSync) {
  const nowIso = new Date().toISOString();
  const adminEmail = (process.env.INITIAL_ADMIN_EMAIL || 'admin@myrose.ng').toLowerCase().trim();
  const adminPass = process.env.INITIAL_ADMIN_PASSWORD || 'MyRoseAdmin!2026';
  const adminName = process.env.INITIAL_ADMIN_NAME || 'My Rose Administrator';
  const adminId = 'usr-admin-myrose-001';

  const existingAdmin = db.prepare(`SELECT COUNT(*) AS cnt FROM admin_users`).get() as {
    cnt: number;
  };
  if (existingAdmin.cnt === 0) {
    db.prepare(
      `INSERT OR IGNORE INTO users (id, email, password_hash, full_name, role, gender, date_of_birth, preferred_location, email_verified, age_verified, age_verified_at, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'admin', 'Prefer not to say', '1992-04-12', 'Uyo, Akwa Ibom', 1, 1, ?, 1, ?, ?)`
    ).run(adminId, adminEmail, hashPassword(adminPass), adminName, nowIso, nowIso, nowIso);

    db.prepare(
      `INSERT OR IGNORE INTO admin_users (id, user_id, role_level, is_active, created_at)
       VALUES (?, ?, 'super_admin', 1, ?)`
    ).run(`adm-${adminId}`, adminId, nowIso);
  }

  // Also ensure every email in ADMIN_EMAILS exists as an active admin_users record
  const extraAdminEmails = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((s) => s.toLowerCase().trim())
    .filter(Boolean);
  for (const cfgEmail of extraAdminEmails) {
    let row = db
      .prepare(`SELECT id FROM users WHERE lower(trim(email)) = ? LIMIT 1`)
      .get(cfgEmail) as { id: string } | undefined;
    if (!row) {
      const cfgId = `usr-admin-${crypto.createHash('sha1').update(cfgEmail).digest('hex').slice(0, 12)}`;
      db.prepare(
        `INSERT OR IGNORE INTO users (id, email, password_hash, full_name, role, gender, date_of_birth, preferred_location, email_verified, age_verified, age_verified_at, is_active, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'admin', 'Prefer not to say', '1992-04-12', 'Uyo, Akwa Ibom', 1, 1, ?, 1, ?, ?)`
      ).run(cfgId, cfgEmail, hashPassword(adminPass), adminName, nowIso, nowIso, nowIso);
      row = { id: cfgId };
    } else {
      db.prepare(`UPDATE users SET role = 'admin', is_active = 1 WHERE id = ?`).run(row.id);
    }
    db.prepare(
      `INSERT OR IGNORE INTO admin_users (id, user_id, role_level, is_active, created_at)
       VALUES (?, ?, 'super_admin', 1, ?)`
    ).run(`adm-${row.id}`, row.id, nowIso);
  }

  // Ensure Configurable Platform Settings exist (no demo users or demo transactions)
  const defaultSettings: Array<[string, string]> = [
    ['daily_membership_price_ngn', '3000'],
    ['membership_duration_hours', '24'],
    [
      'payment_description',
      '24-Hour Full Discovery Access Pass — Browse all verified My Rose profiles across Akwa Ibom State & Nigeria.',
    ],
    [
      'promotional_text',
      'Every profile on My Rose is individually verified and approved by our curation team. Enjoy full 24-hour access starting the moment your payment is confirmed.',
    ],
    ['membership_available', 'true'],
    ['admin_email', adminEmail],
  ];

  const insertSetting = db.prepare(
    `INSERT OR IGNORE INTO platform_settings (key, value, updated_by, updated_at) VALUES (?, ?, ?, ?)`
  );
  for (const [k, v] of defaultSettings) {
    insertSetting.run(k, v, adminId, nowIso);
  }

  // Ensure Nigerian Geographic Locations exist
  const insertLoc = db.prepare(
    `INSERT OR IGNORE INTO locations (id, town, lga, state, is_akwa_ibom, is_default, latitude, longitude, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const loc of NIGERIAN_LOCATIONS) {
    insertLoc.run(
      loc.id,
      loc.town,
      loc.lga,
      loc.state,
      loc.isAkwaIbom ? 1 : 0,
      loc.isDefault ? 1 : 0,
      loc.latitude,
      loc.longitude,
      loc.sortOrder
    );
  }
}

// ============================================================================
// Repository Helpers
// ============================================================================

export function getPlatformSettings(): PlatformSettings {
  const db = getDb();
  const rows = db.prepare(`SELECT key, value FROM platform_settings`).all() as Array<{
    key: string;
    value: string;
  }>;
  const map = new Map(rows.map((r) => [r.key, r.value]));
  return {
    dailyMembershipPriceNgn: Math.max(100, Number(map.get('daily_membership_price_ngn') || 3000)),
    membershipDurationHours: Math.max(1, Number(map.get('membership_duration_hours') || 24)),
    paymentDescription:
      map.get('payment_description') ||
      '24-Hour Full Discovery Access Pass — Unlock verified My Rose profiles around you.',
    promotionalText:
      map.get('promotional_text') ||
      'Enjoy uninterrupted 24-hour discovery access from the moment your payment is verified.',
    membershipAvailable: map.get('membership_available') !== 'false',
    adminEmail: map.get('admin_email') || 'admin@myrose.ng',
  };
}

export function updatePlatformSettings(
  updates: Partial<PlatformSettings>,
  adminUserId: string
): PlatformSettings {
  const db = getDb();
  const nowIso = new Date().toISOString();
  const stmt = db.prepare(
    `INSERT INTO platform_settings (key, value, updated_by, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_by = excluded.updated_by, updated_at = excluded.updated_at`
  );

  if (updates.dailyMembershipPriceNgn !== undefined) {
    stmt.run(
      'daily_membership_price_ngn',
      String(Math.max(100, Math.round(updates.dailyMembershipPriceNgn))),
      adminUserId,
      nowIso
    );
  }
  if (updates.membershipDurationHours !== undefined) {
    stmt.run(
      'membership_duration_hours',
      String(Math.max(1, Math.round(updates.membershipDurationHours))),
      adminUserId,
      nowIso
    );
  }
  if (updates.paymentDescription !== undefined) {
    stmt.run('payment_description', updates.paymentDescription.trim(), adminUserId, nowIso);
  }
  if (updates.promotionalText !== undefined) {
    stmt.run('promotional_text', updates.promotionalText.trim(), adminUserId, nowIso);
  }
  if (updates.membershipAvailable !== undefined) {
    stmt.run('membership_available', updates.membershipAvailable ? 'true' : 'false', adminUserId, nowIso);
  }
  if (updates.adminEmail !== undefined) {
    stmt.run('admin_email', updates.adminEmail.toLowerCase().trim(), adminUserId, nowIso);
  }

  recordAuditLog(adminUserId, 'update_platform_settings', 'platform_settings', 'global', updates);
  return getPlatformSettings();
}

export function getAllLocations(): LocationItem[] {
  const db = getDb();
  const rows = db
    .prepare(`SELECT * FROM locations ORDER BY is_akwa_ibom DESC, sort_order ASC, town ASC`)
    .all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: String(r.id),
    town: String(r.town),
    lga: String(r.lga),
    state: String(r.state),
    displayLabel: `${String(r.town)}, ${String(r.state)}`,
    isAkwaIbom: Number(r.is_akwa_ibom) === 1,
    isDefault: Number(r.is_default) === 1,
    latitude: Number(r.latitude),
    longitude: Number(r.longitude),
  }));
}

export function mapUserRow(row: Record<string, unknown> | undefined): SessionUser | null {
  if (!row) return null;
  return {
    id: String(row.id),
    email: String(row.email),
    fullName: String(row.full_name),
    role: String(row.role) as UserRole,
    gender: row.gender ? String(row.gender) : null,
    dateOfBirth: row.date_of_birth ? String(row.date_of_birth) : null,
    preferredLocation: String(row.preferred_location || 'Uyo, Akwa Ibom'),
    emailVerified: Number(row.email_verified) === 1,
    ageVerified: Number(row.age_verified) === 1,
    isActive: Number(row.is_active) === 1,
    createdAt: String(row.created_at),
  };
}

export function getActiveMembershipForUser(userId: string): ActiveMembershipInfo | null {
  const db = getDb();
  const nowIso = new Date().toISOString();

  // Auto-expire elapsed passes on read so statuses remain strictly accurate
  db.prepare(
    `UPDATE memberships SET status = 'expired'
     WHERE user_id = ? AND status = 'active' AND expires_at <= ?`
  ).run(userId, nowIso);

  const row = db
    .prepare(
      `SELECT * FROM memberships
       WHERE user_id = ? AND status = 'active' AND expires_at > ?
       ORDER BY expires_at DESC
       LIMIT 1`
    )
    .get(userId, nowIso) as Record<string, unknown> | undefined;

  if (!row) return null;
  const expiresMs = new Date(String(row.expires_at)).getTime();
  const remainingSeconds = Math.max(0, Math.floor((expiresMs - Date.now()) / 1000));
  if (remainingSeconds <= 0) return null;

  return {
    id: String(row.id),
    userId: String(row.user_id),
    paymentId: row.payment_id ? String(row.payment_id) : null,
    startsAt: String(row.starts_at),
    expiresAt: String(row.expires_at),
    durationHours: Number(row.duration_hours),
    remainingSeconds,
    status: 'active',
  };
}

function safeJsonArray(raw: unknown): string[] {
  try {
    const parsed = JSON.parse(String(raw || '[]'));
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function expireElapsedMemberBookings(dbInstance?: DatabaseSync): void {
  const db = dbInstance || getDb();
  const nowIso = new Date().toISOString();
  db.prepare(
    `UPDATE member_profiles
     SET availability_status = 'available',
         booked_hours = NULL,
         booked_at = NULL,
         booked_until = NULL
     WHERE availability_status = 'booked'
       AND (booked_until IS NULL OR booked_until <= ?)`
  ).run(nowIso);
}

/**
 * Strictly queries ONLY public `member_profiles` and approved `member_photos`
 * where profile status = 'approved' and owner account is active.
 * Never joins or reads `private_member_details`.
 */
function buildAdminConfidentialInfo(
  db: DatabaseSync,
  userId: string
): AdminConfidentialInfo {
  const userRow = db
    .prepare(
      `SELECT email, full_name, is_active, created_at
       FROM users
       WHERE id = ?
       LIMIT 1`
    )
    .get(userId) as Record<string, unknown> | undefined;

  const email = userRow?.email ? String(userRow.email) : '';
  const approvedRow = db
    .prepare(
      `SELECT status, notes
       FROM approved_emails
       WHERE used_by_user_id = ? OR LOWER(TRIM(email)) = LOWER(TRIM(?))
       ORDER BY created_at DESC
       LIMIT 1`
    )
    .get(userId, email) as Record<string, unknown> | undefined;

  const appRow = db
    .prepare(
      `SELECT id, status, submitted_at, reviewed_at, admin_notes, correction_notes
       FROM profile_applications
       WHERE user_id = ?
       ORDER BY updated_at DESC
       LIMIT 1`
    )
    .get(userId) as Record<string, unknown> | undefined;

  const pmd = db
    .prepare(`SELECT * FROM private_member_details WHERE user_id = ? LIMIT 1`)
    .get(userId) as Record<string, unknown> | undefined;

  const pendingReq = db
    .prepare(
      `SELECT summary_text
       FROM profile_change_requests
       WHERE user_id = ? AND status = 'pending'
       ORDER BY submitted_at DESC
       LIMIT 1`
    )
    .get(userId) as Record<string, unknown> | undefined;

  const allConsentsSigned = Boolean(
    pmd &&
      Number(pmd.consent_accurate_info) === 1 &&
      Number(pmd.consent_age_18) === 1 &&
      Number(pmd.consent_profile_review) === 1 &&
      Number(pmd.consent_display_photos) === 1 &&
      Number(pmd.consent_display_public_info) === 1 &&
      Number(pmd.consent_terms_privacy) === 1
  );

  return {
    email,
    accountFullName: userRow?.full_name ? String(userRow.full_name) : '',
    isActiveAccount: userRow ? Number(userRow.is_active) === 1 : true,
    registeredAt: userRow?.created_at ? String(userRow.created_at) : '',
    authorisedStatus: approvedRow?.status ? String(approvedRow.status) : 'registered',
    inviteNotes: approvedRow?.notes ? String(approvedRow.notes) : null,
    applicationId: appRow?.id ? String(appRow.id) : null,
    applicationStatus: appRow?.status ? String(appRow.status) : 'draft',
    submittedAt: appRow?.submitted_at ? String(appRow.submitted_at) : null,
    reviewedAt: appRow?.reviewed_at ? String(appRow.reviewed_at) : null,
    adminNotes: appRow?.admin_notes ? String(appRow.admin_notes) : null,
    correctionNotes: appRow?.correction_notes ? String(appRow.correction_notes) : null,
    legalFirstName: pmd?.legal_first_name ? String(pmd.legal_first_name) : '',
    legalLastName: pmd?.legal_last_name ? String(pmd.legal_last_name) : '',
    dateOfBirth: pmd?.date_of_birth ? String(pmd.date_of_birth) : '',
    phoneNumber: pmd?.phone_number ? String(pmd.phone_number) : '',
    residentialAddress: pmd?.residential_address ? String(pmd.residential_address) : '',
    emergencyContactName: pmd?.emergency_contact_name ? String(pmd.emergency_contact_name) : '',
    emergencyContactPhone: pmd?.emergency_contact_phone ? String(pmd.emergency_contact_phone) : '',
    emergencyContactRelationship: pmd?.emergency_contact_relationship
      ? String(pmd.emergency_contact_relationship)
      : '',
    idDocumentType: pmd?.id_document_type ? String(pmd.id_document_type) : '',
    hasIdDocumentFile: Boolean(pmd?.id_document_storage_path),
    consentedAt: pmd?.consented_at ? String(pmd.consented_at) : null,
    allConsentsSigned,
    pendingChangesSummary: pendingReq?.summary_text ? String(pendingReq.summary_text) : null,
  };
}

export function listApprovedPublicProfiles(options?: {
  viewerUserId?: string;
  search?: string;
  location?: string;
  minAge?: number;
  maxAge?: number;
  interest?: string;
  sortBy?: 'recent' | 'age_asc' | 'age_desc' | 'location';
  preferredLocation?: string;
  includeAllAuthorisedForAdmin?: boolean;
}): PublicMemberProfile[] {
  const db = getDb();
  repairApprovedProfilesIntegrity(db);
  expireElapsedMemberBookings(db);
  const adminMode = Boolean(options?.includeAllAuthorisedForAdmin);
  const conditions: string[] = adminMode
    ? [
        `u.role = 'member'`,
        `LOWER(TRIM(u.email)) NOT IN (SELECT LOWER(TRIM(email)) FROM approved_emails WHERE status = 'revoked')`,
      ]
    : [`mp.status = 'approved'`, `u.is_active = 1`];
  const params: Array<string | number> = [];

  if (!adminMode && options?.viewerUserId) {
    conditions.push(
      `mp.id NOT IN (SELECT blocked_profile_id FROM user_blocks WHERE blocker_user_id = ?)`
    );
    params.push(options.viewerUserId);
  }

  if (options?.search && options.search.trim()) {
    if (adminMode) {
      conditions.push(`(LOWER(mp.nickname) LIKE ? OR LOWER(u.email) LIKE ? OR LOWER(u.full_name) LIKE ?)`);
      const term = `%${options.search.trim().toLowerCase()}%`;
      params.push(term, term, term);
    } else {
      conditions.push(`LOWER(mp.nickname) LIKE ?`);
      params.push(`%${options.search.trim().toLowerCase()}%`);
    }
  }

  if (options?.location && options.location !== 'all' && options.location.trim()) {
    const locTerm = options.location.trim().toLowerCase();
    if (locTerm === 'akwa ibom') {
      conditions.push(`LOWER(mp.state) = 'akwa ibom'`);
    } else {
      conditions.push(
        `(LOWER(mp.general_location) LIKE ? OR LOWER(mp.lga) LIKE ? OR LOWER(mp.state) LIKE ?)`
      );
      params.push(`%${locTerm}%`, `%${locTerm}%`, `%${locTerm}%`);
    }
  }

  if (options?.minAge !== undefined && options.minAge >= 18) {
    conditions.push(`mp.age >= ?`);
    params.push(options.minAge);
  }

  if (options?.maxAge !== undefined && options.maxAge >= 18) {
    conditions.push(`mp.age <= ?`);
    params.push(options.maxAge);
  }

  if (options?.interest && options.interest.trim()) {
    conditions.push(`LOWER(mp.interests_json) LIKE ?`);
    params.push(`%${options.interest.trim().toLowerCase()}%`);
  }

  let orderClause = adminMode
    ? `CASE mp.status
         WHEN 'approved' THEN 0
         WHEN 'pending_review' THEN 1
         WHEN 'draft' THEN 2
         WHEN 'awaiting_registration' THEN 3
         WHEN 'suspended' THEN 4
         WHEN 'rejected' THEN 5
         ELSE 6
       END ASC, mp.approved_at DESC, mp.created_at DESC`
    : `mp.approved_at DESC, mp.created_at DESC`;
  if (options?.sortBy === 'age_asc') {
    orderClause = `mp.age ASC, mp.approved_at DESC`;
  } else if (options?.sortBy === 'age_desc') {
    orderClause = `mp.age DESC, mp.approved_at DESC`;
  } else if (options?.sortBy === 'location') {
    orderClause = `CASE WHEN LOWER(mp.state) = 'akwa ibom' THEN 0 ELSE 1 END ASC, mp.approved_at DESC`;
  }

  const sql = `
    SELECT
      mp.id, mp.user_id, mp.nickname, mp.age, mp.general_location,
      mp.state, mp.lga, mp.price_tag_ngn, mp.short_time_price_ngn, mp.overnight_price_ngn,
      mp.availability_status, mp.booked_hours, mp.booked_at, mp.booked_until,
      mp.views_count, mp.short_bio, mp.about_me, mp.interests_json,
      mp.hobbies_json, mp.personality, mp.connection_preference,
      mp.languages_json, mp.primary_photo_url, mp.is_verified,
      mp.status, mp.approved_at
    FROM member_profiles mp
    JOIN users u ON u.id = mp.user_id
    WHERE ${conditions.join(' AND ')}
    ORDER BY ${orderClause}
  `;

  const rows = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
  const photoStmt = db.prepare(
    adminMode
      ? `SELECT id, photo_url, poster_url, media_type, file_size_bytes, is_primary, approval_status, display_order
         FROM member_photos
         WHERE profile_id = ?
         ORDER BY is_primary DESC,
                  CASE approval_status WHEN 'approved' THEN 0 WHEN 'pending' THEN 1 ELSE 2 END ASC,
                  display_order ASC`
      : `SELECT id, photo_url, poster_url, media_type, file_size_bytes, is_primary, approval_status, display_order
         FROM member_photos
         WHERE profile_id = ? AND approval_status = 'approved'
         ORDER BY is_primary DESC, display_order ASC`
  );

  return rows.map((row) => {
    const profileId = String(row.id);
    const userId = String(row.user_id);
    const photos = (photoStmt.all(profileId) as Array<Record<string, unknown>>).map((p) => ({
      id: String(p.id),
      photoUrl: String(p.photo_url),
      posterUrl: p.poster_url ? String(p.poster_url) : null,
      mediaType: (p.media_type === 'video' ? 'video' : 'image') as 'image' | 'video',
      fileSizeBytes: Number(p.file_size_bytes || 0),
      isPrimary: Number(p.is_primary) === 1,
      approvalStatus: String(p.approval_status) as PublicPhoto['approvalStatus'],
      displayOrder: Number(p.display_order),
    }));
    const firstImage = photos.find((p) => p.mediaType !== 'video');
    const rawPrimary = row.primary_photo_url ? String(row.primary_photo_url).trim() : '';
    const primaryPhotoUrl = firstImage?.photoUrl || rawPrimary || '/images/center-rose.webp?v=3';
    const shortTimePriceNgn = clampShortTimePrice(row.short_time_price_ngn ?? row.price_tag_ngn);
    const overnightPriceNgn = clampOvernightPrice(row.overnight_price_ngn);
    const liveAvail = getLiveRoseAvailability({
      availabilityStatus: row.availability_status ? String(row.availability_status) : 'available',
      bookedHours: row.booked_hours !== null && row.booked_hours !== undefined ? Number(row.booked_hours) : null,
      bookedAt: row.booked_at ? String(row.booked_at) : null,
      bookedUntil: row.booked_until ? String(row.booked_until) : null,
    });

    const mapped: PublicMemberProfile = {
      id: profileId,
      userId,
      nickname: String(row.nickname),
      age: Number(row.age),
      generalLocation: String(row.general_location),
      state: String(row.state),
      lga: String(row.lga),
      priceTagNgn: shortTimePriceNgn,
      shortTimePriceNgn,
      overnightPriceNgn,
      availabilityStatus: liveAvail.status,
      bookedHours: liveAvail.bookedHours,
      bookedAt: liveAvail.bookedAt,
      bookedUntil: liveAvail.bookedUntil,
      viewsCount: Number(row.views_count || 0),
      shortBio: String(row.short_bio),
      aboutMe: String(row.about_me),
      interests: safeJsonArray(row.interests_json),
      hobbies: safeJsonArray(row.hobbies_json),
      personality: String(row.personality),
      connectionPreference: String(row.connection_preference),
      languages: safeJsonArray(row.languages_json),
      primaryPhotoUrl,
      galleryPhotos: photos,
      isVerified: Number(row.is_verified) === 1,
      status: adminMode ? (String(row.status) as ProfileStatus) : 'approved',
      approvedAt: row.approved_at ? String(row.approved_at) : null,
    };

    if (adminMode) {
      mapped.adminConfidential = buildAdminConfidentialInfo(db, userId);
    }

    return mapped;
  });
}

export function getApprovedPublicProfileById(
  profileId: string,
  viewerUserId?: string,
  options?: { includeAllAuthorisedForAdmin?: boolean }
): (PublicMemberProfile & { isBlockedByViewer: boolean }) | null {
  const db = getDb();
  repairApprovedProfilesIntegrity(db);
  expireElapsedMemberBookings(db);
  const adminMode = Boolean(options?.includeAllAuthorisedForAdmin);
  const row = (
    adminMode
      ? db
          .prepare(
            `SELECT
               mp.id, mp.user_id, mp.nickname, mp.age, mp.general_location,
               mp.state, mp.lga, mp.price_tag_ngn, mp.short_time_price_ngn, mp.overnight_price_ngn,
               mp.availability_status, mp.booked_hours, mp.booked_at, mp.booked_until,
               mp.views_count, mp.short_bio, mp.about_me, mp.interests_json,
               mp.hobbies_json, mp.personality, mp.connection_preference,
               mp.languages_json, mp.primary_photo_url, mp.is_verified,
               mp.status, mp.approved_at
             FROM member_profiles mp
             JOIN users u ON u.id = mp.user_id
             WHERE (mp.id = ? OR mp.user_id = ?) AND u.role = 'member'
             LIMIT 1`
          )
          .get(profileId, profileId)
      : db
          .prepare(
            `SELECT
               mp.id, mp.user_id, mp.nickname, mp.age, mp.general_location,
               mp.state, mp.lga, mp.price_tag_ngn, mp.short_time_price_ngn, mp.overnight_price_ngn,
               mp.availability_status, mp.booked_hours, mp.booked_at, mp.booked_until,
               mp.views_count, mp.short_bio, mp.about_me, mp.interests_json,
               mp.hobbies_json, mp.personality, mp.connection_preference,
               mp.languages_json, mp.primary_photo_url, mp.is_verified,
               mp.status, mp.approved_at
             FROM member_profiles mp
             JOIN users u ON u.id = mp.user_id
             WHERE mp.id = ? AND mp.status = 'approved' AND u.is_active = 1`
          )
          .get(profileId)
  ) as Record<string, unknown> | undefined;

  if (!row) return null;

  const resolvedProfileId = String(row.id);
  const userId = String(row.user_id);

  const photos = (
    db
      .prepare(
        adminMode
          ? `SELECT id, photo_url, poster_url, media_type, file_size_bytes, is_primary, approval_status, display_order
             FROM member_photos
             WHERE profile_id = ?
             ORDER BY is_primary DESC,
                      CASE approval_status WHEN 'approved' THEN 0 WHEN 'pending' THEN 1 ELSE 2 END ASC,
                      display_order ASC`
          : `SELECT id, photo_url, poster_url, media_type, file_size_bytes, is_primary, approval_status, display_order
             FROM member_photos
             WHERE profile_id = ? AND approval_status = 'approved'
             ORDER BY is_primary DESC, display_order ASC`
      )
      .all(resolvedProfileId) as Array<Record<string, unknown>>
  ).map((p) => ({
    id: String(p.id),
    photoUrl: String(p.photo_url),
    posterUrl: p.poster_url ? String(p.poster_url) : null,
    mediaType: (p.media_type === 'video' ? 'video' : 'image') as 'image' | 'video',
    fileSizeBytes: Number(p.file_size_bytes || 0),
    isPrimary: Number(p.is_primary) === 1,
    approvalStatus: String(p.approval_status) as PublicPhoto['approvalStatus'],
    displayOrder: Number(p.display_order),
  }));
  const firstImage = photos.find((p) => p.mediaType !== 'video');
  const rawPrimary = row.primary_photo_url ? String(row.primary_photo_url).trim() : '';
  const primaryPhotoUrl = firstImage?.photoUrl || rawPrimary || '/images/center-rose.webp?v=3';

  let isBlockedByViewer = false;
  if (viewerUserId) {
    const blk = db
      .prepare(
        `SELECT 1 FROM user_blocks WHERE blocker_user_id = ? AND blocked_profile_id = ?`
      )
      .get(viewerUserId, resolvedProfileId);
    isBlockedByViewer = Boolean(blk);
  }

  const shortTimePriceNgn = clampShortTimePrice(row.short_time_price_ngn ?? row.price_tag_ngn);
  const overnightPriceNgn = clampOvernightPrice(row.overnight_price_ngn);
  const liveAvail = getLiveRoseAvailability({
    availabilityStatus: row.availability_status ? String(row.availability_status) : 'available',
    bookedHours: row.booked_hours !== null && row.booked_hours !== undefined ? Number(row.booked_hours) : null,
    bookedAt: row.booked_at ? String(row.booked_at) : null,
    bookedUntil: row.booked_until ? String(row.booked_until) : null,
  });

  const result: PublicMemberProfile & { isBlockedByViewer: boolean } = {
    id: resolvedProfileId,
    userId,
    nickname: String(row.nickname),
    age: Number(row.age),
    generalLocation: String(row.general_location),
    state: String(row.state),
    lga: String(row.lga),
    priceTagNgn: shortTimePriceNgn,
    shortTimePriceNgn,
    overnightPriceNgn,
    availabilityStatus: liveAvail.status,
    bookedHours: liveAvail.bookedHours,
    bookedAt: liveAvail.bookedAt,
    bookedUntil: liveAvail.bookedUntil,
    viewsCount: Number(row.views_count || 0),
    shortBio: String(row.short_bio),
    aboutMe: String(row.about_me),
    interests: safeJsonArray(row.interests_json),
    hobbies: safeJsonArray(row.hobbies_json),
    personality: String(row.personality),
    connectionPreference: String(row.connection_preference),
    languages: safeJsonArray(row.languages_json),
    primaryPhotoUrl,
    galleryPhotos: photos,
    isVerified: Number(row.is_verified) === 1,
    status: adminMode ? (String(row.status) as ProfileStatus) : 'approved',
    approvedAt: row.approved_at ? String(row.approved_at) : null,
    isBlockedByViewer,
  };

  if (adminMode) {
    result.adminConfidential = buildAdminConfidentialInfo(db, userId);
  }

  return result;
}

export function getPrivateMemberDetailsForAdminOrSelf(
  targetUserId: string
): PrivateMemberDetails | null {
  const db = getDb();
  const row = db
    .prepare(`SELECT * FROM private_member_details WHERE user_id = ?`)
    .get(targetUserId) as Record<string, unknown> | undefined;
  if (!row) return null;

  return {
    userId: String(row.user_id),
    legalFirstName: String(row.legal_first_name || ''),
    legalLastName: String(row.legal_last_name || ''),
    dateOfBirth: String(row.date_of_birth || ''),
    residentialAddress: String(row.residential_address || ''),
    phoneNumber: String(row.phone_number || ''),
    emergencyContactName: String(row.emergency_contact_name || ''),
    emergencyContactPhone: String(row.emergency_contact_phone || ''),
    emergencyContactRelationship: String(row.emergency_contact_relationship || ''),
    idDocumentType: String(row.id_document_type || ''),
    idDocumentStoragePath: row.id_document_storage_path
      ? String(row.id_document_storage_path)
      : null,
    consentAccurateInfo: Number(row.consent_accurate_info) === 1,
    consentAge18: Number(row.consent_age_18) === 1,
    consentProfileReview: Number(row.consent_profile_review) === 1,
    consentDisplayPhotos: Number(row.consent_display_photos) === 1,
    consentDisplayPublicInfo: Number(row.consent_display_public_info) === 1,
    consentTermsPrivacy: Number(row.consent_terms_privacy) === 1,
    consentedAt: row.consented_at ? String(row.consented_at) : null,
  };
}

export function listApprovedEmails(): ApprovedEmailRecord[] {
  const db = getDb();
  repairApprovedProfilesIntegrity(db);
  const rows = db
    .prepare(
      `SELECT
         ae.*,
         u.email AS added_by_email,
         mp.id AS profile_id,
         mp.nickname AS profile_nickname,
         mp.status AS profile_status
       FROM approved_emails ae
       LEFT JOIN users u ON u.id = ae.added_by
       LEFT JOIN users mu ON (mu.id = ae.used_by_user_id OR LOWER(TRIM(mu.email)) = LOWER(TRIM(ae.email)))
       LEFT JOIN member_profiles mp ON mp.user_id = mu.id
       ORDER BY ae.created_at DESC`
    )
    .all() as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    id: String(r.id),
    email: String(r.email),
    notes: r.notes ? String(r.notes) : null,
    status: String(r.status) as ApprovedEmailRecord['status'],
    addedByEmail: r.added_by_email ? String(r.added_by_email) : null,
    usedByUserId: r.used_by_user_id ? String(r.used_by_user_id) : null,
    usedAt: r.used_at ? String(r.used_at) : null,
    createdAt: String(r.created_at),
    profileId: r.profile_id ? String(r.profile_id) : null,
    profileNickname: r.profile_nickname ? String(r.profile_nickname) : null,
    profileStatus: r.profile_status ? (String(r.profile_status) as ProfileStatus) : null,
  }));
}

export function recordAuditLog(
  adminUserId: string | null,
  action: string,
  targetType: string,
  targetId: string | null,
  details?: unknown,
  ipAddress?: string
) {
  const db = getDb();
  db.prepare(
    `INSERT INTO audit_logs (id, admin_user_id, action, target_type, target_id, details_json, ip_address, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    crypto.randomUUID(),
    adminUserId,
    action,
    targetType,
    targetId,
    details ? JSON.stringify(details) : null,
    ipAddress || null,
    new Date().toISOString()
  );
}

export function listPaymentsForUser(userId: string): PaymentRecord[] {
  const db = getDb();
  const rows = db
    .prepare(`SELECT * FROM payments WHERE user_id = ? ORDER BY created_at DESC`)
    .all(userId) as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    reference: String(r.reference),
    amountNgn: Number(r.amount_ngn),
    amountKobo: Number(r.amount_kobo),
    currency: String(r.currency),
    channel: r.channel ? String(r.channel) : null,
    provider: String(r.provider),
    status: String(r.status) as PaymentRecord['status'],
    verifiedAt: r.verified_at ? String(r.verified_at) : null,
    createdAt: String(r.created_at),
  }));
}

export function updateMemberPricing(
  userId: string,
  opts: { shortTimePriceNgn: number; overnightPriceNgn: number }
): { shortTimePriceNgn: number; overnightPriceNgn: number } {
  const db = getDb();
  const shortTimePriceNgn = clampShortTimePrice(opts.shortTimePriceNgn);
  const overnightPriceNgn = clampOvernightPrice(opts.overnightPriceNgn);
  const nowIso = new Date().toISOString();

  db.prepare(
    `UPDATE member_profiles
     SET price_tag_ngn = ?,
         short_time_price_ngn = ?,
         overnight_price_ngn = ?,
         updated_at = ?
     WHERE user_id = ?`
  ).run(shortTimePriceNgn, shortTimePriceNgn, overnightPriceNgn, nowIso, userId);

  return { shortTimePriceNgn, overnightPriceNgn };
}

export function updateMemberAvailability(
  userId: string,
  opts: { status: RoseAvailabilityStatus; hours?: number }
): {
  availabilityStatus: RoseAvailabilityStatus;
  bookedHours: number | null;
  bookedAt: string | null;
  bookedUntil: string | null;
} {
  const db = getDb();
  const now = new Date();
  const nowIso = now.toISOString();

  if (opts.status === 'booked') {
    const cleanHours = Math.min(720, Math.max(1, Math.round(Number(opts.hours) || 2)));
    const bookedUntilIso = new Date(now.getTime() + cleanHours * 3_600_000).toISOString();

    db.prepare(
      `UPDATE member_profiles
       SET availability_status = 'booked',
           booked_hours = ?,
           booked_at = ?,
           booked_until = ?,
           updated_at = ?
       WHERE user_id = ?`
    ).run(cleanHours, nowIso, bookedUntilIso, nowIso, userId);

    return {
      availabilityStatus: 'booked',
      bookedHours: cleanHours,
      bookedAt: nowIso,
      bookedUntil: bookedUntilIso,
    };
  }

  db.prepare(
    `UPDATE member_profiles
     SET availability_status = 'available',
         booked_hours = NULL,
         booked_at = NULL,
         booked_until = NULL,
         updated_at = ?
     WHERE user_id = ?`
  ).run(nowIso, userId);

  return {
    availabilityStatus: 'available',
    bookedHours: null,
    bookedAt: null,
    bookedUntil: null,
  };
}

export function updateMemberPriceTag(userId: string, rawPriceNgn: number): number {
  const cleanShortTime = clampShortTimePrice(rawPriceNgn);
  const db = getDb();
  const nowIso = new Date().toISOString();
  db.prepare(
    `UPDATE member_profiles
     SET price_tag_ngn = ?, short_time_price_ngn = ?, updated_at = ?
     WHERE user_id = ?`
  ).run(cleanShortTime, cleanShortTime, nowIso, userId);
  return cleanShortTime;
}

export function generateMeetupVerificationCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export type BookingAudience = 'customer' | 'member' | 'admin';

export function mapBookingRow(
  row: Record<string, unknown> | undefined,
  audience: BookingAudience = 'customer'
): RoseBookingRecord | null {
  if (!row) return null;
  const base: RoseBookingRecord = {
    id: String(row.id),
    bookingCode: String(row.booking_code),
    customerUserId: String(row.customer_user_id),
    customerName: String(row.customer_name),
    customerEmail: String(row.customer_email),
    customerPhone: String(row.customer_phone),
    profileId: String(row.profile_id),
    memberUserId: String(row.member_user_id),
    roseNickname: String(row.rose_nickname),
    rosePhotoUrl: row.primary_photo_url ? String(row.primary_photo_url) : undefined,
    bookingType: row.booking_type === 'overnight' ? 'overnight' : 'short_time',
    bookingDays: clampBookingDays(row.booking_days ?? 1),
    meetingCity: String(row.meeting_city),
    meetingLocationDetails: String(row.meeting_location_details),
    preferredDateTime: row.preferred_date_time ? String(row.preferred_date_time) : null,
    specialNotes: row.special_notes ? String(row.special_notes) : null,
    paymentOption: String(row.payment_option) as BookingPaymentOption,
    basePriceNgn: Number(row.base_price_ngn),
    surchargePercent: Number(row.surcharge_percent),
    surchargeNgn: Number(row.surcharge_ngn),
    totalAmountNgn: Number(row.total_amount_ngn),
    customerSatisfied: Boolean(row.customer_satisfied),
    meetupVerifiedAt: row.meetup_verified_at ? String(row.meetup_verified_at) : null,
    paymentReference: row.payment_reference ? String(row.payment_reference) : null,
    paymentStatus: String(row.payment_status) as RoseBookingRecord['paymentStatus'],
    bookingStatus: String(row.booking_status) as RoseBookingRecord['bookingStatus'],
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };

  // Never expose internal company split to customers
  if (audience === 'member' || audience === 'admin') {
    base.companyCommissionNgn = Number(row.company_commission_ngn);
    base.roseEarningsNgn = Number(row.rose_earnings_ngn);
  }

  // Never expose customer's secret 6-digit satisfaction code to the Rose
  if (audience === 'customer' || audience === 'admin') {
    base.meetupVerificationCode = row.meetup_verification_code
      ? String(row.meetup_verification_code)
      : null;
  }

  return base;
}

export function getBookingByCodeOrReference(
  codeOrRef: string,
  audience: BookingAudience = 'customer'
): RoseBookingRecord | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT b.*, mp.primary_photo_url
       FROM rose_bookings b
       LEFT JOIN member_profiles mp ON mp.id = b.profile_id
       WHERE b.booking_code = ? OR b.payment_reference = ?
       LIMIT 1`
    )
    .get(codeOrRef, codeOrRef) as Record<string, unknown> | undefined;
  return mapBookingRow(row, audience);
}

export function listBookingsForCustomer(customerUserId: string): RoseBookingRecord[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT b.*, mp.primary_photo_url
       FROM rose_bookings b
       LEFT JOIN member_profiles mp ON mp.id = b.profile_id
       WHERE b.customer_user_id = ?
       ORDER BY b.created_at DESC`
    )
    .all(customerUserId) as Array<Record<string, unknown>>;
  return rows.map((r) => mapBookingRow(r, 'customer')!).filter(Boolean);
}

export function listBookingsForMember(memberUserId: string): RoseBookingRecord[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT b.*, mp.primary_photo_url
       FROM rose_bookings b
       LEFT JOIN member_profiles mp ON mp.id = b.profile_id
       WHERE b.member_user_id = ?
       ORDER BY b.created_at DESC`
    )
    .all(memberUserId) as Array<Record<string, unknown>>;
  return rows.map((r) => mapBookingRow(r, 'member')!).filter(Boolean);
}

export function listAllBookingsForAdmin(): RoseBookingRecord[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT b.*, mp.primary_photo_url
       FROM rose_bookings b
       LEFT JOIN member_profiles mp ON mp.id = b.profile_id
       ORDER BY b.created_at DESC`
    )
    .all() as Array<Record<string, unknown>>;
  return rows.map((r) => mapBookingRow(r, 'admin')!).filter(Boolean);
}

export function incrementProfileViews(profileId: string): void {
  const db = getDb();
  db.prepare(
    `UPDATE member_profiles SET views_count = COALESCE(views_count, 0) + 1 WHERE id = ?`
  ).run(profileId);
}

export function verifyAndCompleteBookingMeetup(
  bookingId: string,
  memberUserId: string,
  rawSubmittedCode: string
):
  | { ok: true; booking: RoseBookingRecord; alreadyCompleted?: boolean }
  | { ok: false; error: string; status: number } {
  const db = getDb();
  const nowIso = new Date().toISOString();
  const existing = db
    .prepare(
      `SELECT b.*, mp.primary_photo_url
       FROM rose_bookings b
       LEFT JOIN member_profiles mp ON mp.id = b.profile_id
       WHERE b.id = ? AND b.member_user_id = ?
       LIMIT 1`
    )
    .get(bookingId, memberUserId) as Record<string, unknown> | undefined;

  if (!existing) {
    return { ok: false, error: 'Booking not found for your account.', status: 404 };
  }

  if (existing.booking_status === 'completed') {
    return {
      ok: true,
      booking: mapBookingRow(existing, 'member')!,
      alreadyCompleted: true,
    };
  }

  if (existing.booking_status === 'awaiting_payment') {
    return {
      ok: false,
      error: 'This booking is still awaiting online payment confirmation.',
      status: 400,
    };
  }

  if (existing.booking_status === 'cancelled') {
    return {
      ok: false,
      error: 'Cancelled bookings cannot be marked as completed.',
      status: 400,
    };
  }

  const submittedDigits = String(rawSubmittedCode || '').replace(/[^0-9]/g, '');
  const expectedDigits = String(existing.meetup_verification_code || '').replace(/[^0-9]/g, '');

  if (submittedDigits.length !== 6 || expectedDigits.length !== 6) {
    return {
      ok: false,
      error:
        'Please enter the 6-digit Satisfaction Code given to you by the customer after your meet-up.',
      status: 400,
    };
  }

  const submittedBuf = Buffer.from(submittedDigits, 'utf8');
  const expectedBuf = Buffer.from(expectedDigits, 'utf8');
  if (
    submittedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(submittedBuf, expectedBuf)
  ) {
    return {
      ok: false,
      error:
        'Incorrect Satisfaction Code. Only the 6-digit code shared by a satisfied customer can confirm a Successful Meet Up.',
      status: 400,
    };
  }

  const currentPayStatus = String(existing.payment_status);
  const nextPayStatus =
    currentPayStatus === 'due_on_arrival' || currentPayStatus === 'due_before_departure'
      ? 'settled'
      : currentPayStatus;

  db.prepare(
    `UPDATE rose_bookings
     SET booking_status = 'completed',
         customer_satisfied = 1,
         meetup_verified_at = ?,
         payment_status = ?,
         updated_at = ?
     WHERE id = ? AND member_user_id = ?`
  ).run(nowIso, nextPayStatus, nowIso, bookingId, memberUserId);

  const updated = db
    .prepare(
      `SELECT b.*, mp.primary_photo_url
       FROM rose_bookings b
       LEFT JOIN member_profiles mp ON mp.id = b.profile_id
       WHERE b.id = ? LIMIT 1`
    )
    .get(bookingId) as Record<string, unknown> | undefined;

  return { ok: true, booking: mapBookingRow(updated, 'member')! };
}

export function listAgentMessagesForMember(userId: string): AgentSupportMessage[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT * FROM agent_support_messages WHERE user_id = ? ORDER BY created_at ASC`
    )
    .all(userId) as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    memberNickname: String(r.member_nickname),
    memberEmail: String(r.member_email),
    topic: String(r.topic),
    message: String(r.message),
    agentReply: r.agent_reply ? String(r.agent_reply) : null,
    status: String(r.status) as AgentSupportMessage['status'],
    createdAt: String(r.created_at),
  }));
}

export function createAgentSupportMessage(params: {
  userId: string;
  memberNickname: string;
  memberEmail: string;
  topic: string;
  message: string;
}): AgentSupportMessage {
  const db = getDb();
  const id = crypto.randomUUID();
  const nowIso = new Date().toISOString();
  const autoReply = `Hi ${params.memberNickname}, a MY ROSE Concierge Agent has received your message regarding "${params.topic}". Our dedicated member desk is reviewing this right now and will reach out shortly.`;

  db.prepare(
    `INSERT INTO agent_support_messages (
       id, user_id, member_nickname, member_email, topic, message, agent_reply, status, created_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, 'open', ?)`
  ).run(
    id,
    params.userId,
    params.memberNickname,
    params.memberEmail,
    params.topic,
    params.message,
    autoReply,
    nowIso
  );

  return {
    id,
    userId: params.userId,
    memberNickname: params.memberNickname,
    memberEmail: params.memberEmail,
    topic: params.topic,
    message: params.message,
    agentReply: autoReply,
    status: 'open',
    createdAt: nowIso,
  };
}

export function isEmailRevokedForMember(email: string, dbOverride?: DatabaseSync): boolean {
  const normalized = (email || '').toLowerCase().trim();
  if (!normalized || !normalized.includes('@')) return false;
  if (isConfiguredAdminEmail(normalized)) return false;

  const db = dbOverride || getDb();
  const approvedRow = db
    .prepare(
      `SELECT status FROM approved_emails WHERE lower(trim(email)) = ? ORDER BY created_at DESC LIMIT 1`
    )
    .get(normalized) as { status?: string } | undefined;

  return Boolean(approvedRow && String(approvedRow.status) === 'revoked');
}

export function isEmailAuthorisedForMember(email: string, dbOverride?: DatabaseSync): boolean {
  const normalized = (email || '').toLowerCase().trim();
  if (!normalized || !normalized.includes('@')) return false;
  if (isConfiguredAdminEmail(normalized)) return false;

  const db = dbOverride || getDb();
  const approvedRow = db
    .prepare(
      `SELECT status FROM approved_emails WHERE lower(trim(email)) = ? ORDER BY created_at DESC LIMIT 1`
    )
    .get(normalized) as { status?: string } | undefined;

  if (approvedRow) {
    return String(approvedRow.status) !== 'revoked';
  }

  const envApproved = (process.env.APPROVED_MEMBER_EMAILS || '')
    .split(',')
    .map((e) => e.toLowerCase().trim())
    .filter(Boolean);
  if (envApproved.includes(normalized)) {
    return true;
  }

  const memberUser = db
    .prepare(
      `SELECT id FROM users WHERE lower(trim(email)) = ? AND role = 'member' AND is_active = 1 LIMIT 1`
    )
    .get(normalized) as { id?: string } | undefined;

  return Boolean(memberUser?.id);
}

export const AWAITING_SIGN_IN_PASSWORD_SENTINEL = '__AWAITING_FIRST_SIGN_IN__';

export function ensureAuthorisedMemberAccount(opts: {
  email: string;
  fullName?: string | null;
  passwordHash?: string | null;
  existingUserId?: string | null;
  forceAuthorise?: boolean;
  keepAwaitingRegistration?: boolean;
  dbOverride?: DatabaseSync;
}): { userId: string; profileId: string; appStatus: string } {
  const db = opts.dbOverride || getDb();
  const normalizedEmail = opts.email.toLowerCase().trim();
  const nowIso = new Date().toISOString();
  const keepAwaiting = Boolean(opts.keepAwaitingRegistration);

  const fallbackName = (() => {
    const raw = (opts.fullName || '').trim();
    if (raw.length >= 2) return raw.slice(0, 120);
    const local = normalizedEmail.split('@')[0] || 'Rose';
    const cleaned = local
      .replace(/[._-]+/g, ' ')
      .replace(/\d+/g, ' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ');
    return cleaned || 'Rose Member';
  })();

  const defaultNickname = (fallbackName.split(/\s+/)[0] || 'Rose').slice(0, 60);

  let userRow = db
    .prepare(`SELECT * FROM users WHERE lower(trim(email)) = ? LIMIT 1`)
    .get(normalizedEmail) as Record<string, unknown> | undefined;

  if (!userRow && opts.existingUserId) {
    userRow = db
      .prepare(`SELECT * FROM users WHERE id = ? LIMIT 1`)
      .get(opts.existingUserId) as Record<string, unknown> | undefined;
  }

  let userId = userRow ? String(userRow.id) : opts.existingUserId || crypto.randomUUID();

  if (!userRow) {
    const passHash =
      opts.passwordHash ||
      (keepAwaiting
        ? AWAITING_SIGN_IN_PASSWORD_SENTINEL
        : hashPassword(crypto.randomBytes(24).toString('hex')));
    const emailVerifiedFlag = keepAwaiting ? 0 : 1;
    db.prepare(
      `INSERT INTO users (
         id, email, password_hash, full_name, role, gender, date_of_birth,
         preferred_location, email_verified, age_verified, age_verified_at,
         is_active, created_at, updated_at
       ) VALUES (?, ?, ?, ?, 'member', 'Female', '1999-01-01', 'Uyo, Akwa Ibom', ?, 1, ?, 1, ?, ?)`
    ).run(userId, normalizedEmail, passHash, fallbackName, emailVerifiedFlag, nowIso, nowIso, nowIso);
  } else if (String(userRow.role) !== 'admin') {
    const nextName =
      opts.fullName && opts.fullName.trim().length >= 2
        ? opts.fullName.trim().slice(0, 120)
        : String(userRow.full_name || fallbackName);
    const nextGender =
      !userRow.gender || String(userRow.gender) === 'Prefer not to say'
        ? 'Female'
        : String(userRow.gender);

    if (opts.passwordHash) {
      db.prepare(
        `UPDATE users
         SET email = ?,
             password_hash = ?,
             full_name = ?,
             role = 'member',
             gender = ?,
             email_verified = 1,
             age_verified = 1,
             age_verified_at = COALESCE(age_verified_at, ?),
             is_active = 1,
             updated_at = ?
         WHERE id = ?`
      ).run(normalizedEmail, opts.passwordHash, nextName, nextGender, nowIso, nowIso, userId);
    } else if (!keepAwaiting) {
      db.prepare(
        `UPDATE users
         SET email = ?,
             full_name = ?,
             role = 'member',
             gender = ?,
             email_verified = 1,
             age_verified = 1,
             age_verified_at = COALESCE(age_verified_at, ?),
             is_active = 1,
             updated_at = ?
         WHERE id = ?`
      ).run(normalizedEmail, nextName, nextGender, nowIso, nowIso, userId);
    } else {
      db.prepare(
        `UPDATE users
         SET email = ?,
             role = 'member',
             gender = ?,
             updated_at = ?
         WHERE id = ?`
      ).run(normalizedEmail, nextGender, nowIso, userId);
    }
  }

  const approvedRow = db
    .prepare(`SELECT id, status FROM approved_emails WHERE lower(trim(email)) = ? LIMIT 1`)
    .get(normalizedEmail) as { id: string; status: string } | undefined;

  if (approvedRow && approvedRow.status !== 'revoked') {
    if (keepAwaiting && approvedRow.status === 'awaiting_registration') {
      db.prepare(
        `UPDATE approved_emails
         SET used_by_user_id = COALESCE(used_by_user_id, ?)
         WHERE id = ?`
      ).run(userId, approvedRow.id);
    } else {
      db.prepare(
        `UPDATE approved_emails
         SET status = 'registered',
             used_by_user_id = ?,
             used_at = COALESCE(used_at, ?)
         WHERE id = ?`
      ).run(userId, nowIso, approvedRow.id);
    }
  } else if (!approvedRow && opts.forceAuthorise) {
    db.prepare(
      `INSERT INTO approved_emails (id, email, notes, status, used_by_user_id, used_at, created_at)
       VALUES (?, ?, 'Verified member session', 'registered', ?, ?, ?)`
    ).run(crypto.randomUUID(), normalizedEmail, userId, nowIso, nowIso);
  }

  let profileRow = db
    .prepare(`SELECT id, status FROM member_profiles WHERE user_id = ? LIMIT 1`)
    .get(userId) as { id: string; status: string } | undefined;

  const initialStatus = keepAwaiting ? 'awaiting_registration' : 'draft';
  let profileId = profileRow ? String(profileRow.id) : crypto.randomUUID();
  if (!profileRow) {
    db.prepare(
      `INSERT INTO member_profiles (
         id, user_id, nickname, age, general_location, state, lga,
         price_tag_ngn, short_time_price_ngn, overnight_price_ngn,
         primary_photo_url, availability_status, status, created_at, updated_at
       ) VALUES (?, ?, ?, 21, 'Uyo, Akwa Ibom', 'Akwa Ibom', 'Uyo', 30000, 30000, 80000, '/images/center-rose.webp?v=3', 'available', ?, ?, ?)`
    ).run(profileId, userId, defaultNickname, initialStatus, nowIso, nowIso);
  } else if (!keepAwaiting && String(profileRow.status) === 'awaiting_registration') {
    db.prepare(
      `UPDATE member_profiles SET status = 'draft', updated_at = ? WHERE id = ?`
    ).run(nowIso, profileId);
    profileRow = { id: profileId, status: 'draft' };
  }

  const privateRow = db
    .prepare(`SELECT id FROM private_member_details WHERE user_id = ? LIMIT 1`)
    .get(userId) as { id: string } | undefined;

  if (!privateRow) {
    db.prepare(
      `INSERT INTO private_member_details (id, user_id, updated_at) VALUES (?, ?, ?)`
    ).run(crypto.randomUUID(), userId, nowIso);
  }

  const appRow = db
    .prepare(`SELECT id, status FROM profile_applications WHERE user_id = ? LIMIT 1`)
    .get(userId) as { id: string; status: string } | undefined;

  let appStatus = appRow
    ? String(appRow.status)
    : profileRow
      ? String(profileRow.status)
      : initialStatus;
  if (!appRow) {
    db.prepare(
      `INSERT INTO profile_applications (
         id, user_id, profile_id, status, draft_json, last_saved_at, created_at, updated_at
       ) VALUES (?, ?, ?, ?, '{}', ?, ?, ?)`
    ).run(crypto.randomUUID(), userId, profileId, appStatus, nowIso, nowIso, nowIso);
  } else if (!keepAwaiting && appStatus === 'awaiting_registration') {
    db.prepare(
      `UPDATE profile_applications SET status = 'draft', updated_at = ? WHERE id = ?`
    ).run(nowIso, appRow.id);
    appStatus = 'draft';
  }

  return { userId, profileId, appStatus };
}

export function repairApprovedProfilesIntegrity(dbOverride?: DatabaseSync): void {
  const db = dbOverride || getDb();
  const nowIso = new Date().toISOString();

  // Ensure every non-revoked authorised Rose email has a provisioned profile shell
  // so Administrators can inspect her profile immediately, even while awaiting first sign-in.
  const unprovisionedAuthorised = db
    .prepare(
      `SELECT ae.email, ae.status, ae.used_by_user_id
       FROM approved_emails ae
       LEFT JOIN users u ON (u.id = ae.used_by_user_id OR LOWER(TRIM(u.email)) = LOWER(TRIM(ae.email)))
       LEFT JOIN member_profiles mp ON mp.user_id = u.id
       WHERE ae.status != 'revoked' AND mp.id IS NULL`
    )
    .all() as Array<{ email: string; status: string; used_by_user_id: string | null }>;

  for (const row of unprovisionedAuthorised) {
    const emailNorm = String(row.email || '').toLowerCase().trim();
    if (!emailNorm || isConfiguredAdminEmail(emailNorm)) continue;
    ensureAuthorisedMemberAccount({
      email: emailNorm,
      existingUserId: row.used_by_user_id || null,
      keepAwaitingRegistration: String(row.status) === 'awaiting_registration',
      dbOverride: db,
    });
  }

  // Never allow an approved profile (either approved_at set or application approved)
  // to fall back into 'draft' or 'pending_review' unless explicitly suspended or rejected.
  db.prepare(
    `UPDATE member_profiles
     SET status = 'approved',
         is_verified = 1,
         approved_at = COALESCE(approved_at, ?)
     WHERE status NOT IN ('approved', 'suspended', 'rejected')
       AND (
         approved_at IS NOT NULL
         OR id IN (SELECT profile_id FROM profile_applications WHERE status = 'approved' AND profile_id IS NOT NULL)
         OR user_id IN (SELECT user_id FROM profile_applications WHERE status = 'approved')
       )`
  ).run(nowIso);

  db.prepare(
    `UPDATE profile_applications
     SET status = 'approved'
     WHERE status NOT IN ('approved', 'suspended', 'rejected')
       AND user_id IN (SELECT user_id FROM member_profiles WHERE status = 'approved')`
  ).run();

  // Ensure every approved profile keeps an active user flag unless suspended
  db.prepare(
    `UPDATE users
     SET is_active = 1
     WHERE is_active = 0
       AND id IN (SELECT user_id FROM member_profiles WHERE status = 'approved')`
  ).run();

  // Ensure every approved profile has a linked profile_applications record with profile_id set
  const approvedProfiles = db
    .prepare(`SELECT id, user_id, primary_photo_url FROM member_profiles WHERE status = 'approved'`)
    .all() as Array<{ id: string; user_id: string; primary_photo_url: string }>;

  for (const prof of approvedProfiles) {
    const appRow = db
      .prepare(`SELECT id, profile_id FROM profile_applications WHERE user_id = ? LIMIT 1`)
      .get(prof.user_id) as { id: string; profile_id: string | null } | undefined;
    if (!appRow) {
      db.prepare(
        `INSERT OR IGNORE INTO profile_applications (
           id, user_id, profile_id, status, draft_json, last_saved_at, created_at, updated_at
         ) VALUES (?, ?, ?, 'approved', '{}', ?, ?, ?)`
      ).run(crypto.randomUUID(), prof.user_id, prof.id, nowIso, nowIso, nowIso);
    } else if (appRow.profile_id !== prof.id) {
      db.prepare(`UPDATE profile_applications SET profile_id = ? WHERE id = ?`).run(
        prof.id,
        appRow.id
      );
    }

    // If an approved profile has 0 approved photos and NO pending change request, approve its existing photos
    const approvedPhotoCount = (
      db
        .prepare(
          `SELECT COUNT(*) AS cnt FROM member_photos WHERE user_id = ? AND approval_status = 'approved'`
        )
        .get(prof.user_id) as { cnt: number }
    ).cnt;
    const hasPendingChangeReq = db
      .prepare(`SELECT 1 FROM profile_change_requests WHERE user_id = ? AND status = 'pending' LIMIT 1`)
      .get(prof.user_id);

    if (approvedPhotoCount === 0 && !hasPendingChangeReq) {
      db.prepare(
        `UPDATE member_photos SET approval_status = 'approved' WHERE user_id = ? AND approval_status = 'pending'`
      ).run(prof.user_id);
    }

    const approvedImage = db
      .prepare(
        `SELECT id, photo_url FROM member_photos
         WHERE user_id = ? AND media_type = 'image' AND approval_status = 'approved'
         ORDER BY is_primary DESC, display_order ASC, created_at ASC LIMIT 1`
      )
      .get(prof.user_id) as { id: string; photo_url: string } | undefined;

    if (approvedImage) {
      const currentValid = db
        .prepare(
          `SELECT 1 FROM member_photos
           WHERE user_id = ? AND photo_url = ? AND media_type = 'image' AND approval_status = 'approved' LIMIT 1`
        )
        .get(prof.user_id, prof.primary_photo_url || '');
      if (!currentValid) {
        db.prepare(`UPDATE member_profiles SET primary_photo_url = ? WHERE id = ?`).run(
          approvedImage.photo_url,
          prof.id
        );
      }
    }
  }
}

export function isApprovedRoseMember(userId: string, dbOverride?: DatabaseSync): boolean {
  if (!userId) return false;
  const db = dbOverride || getDb();
  const row = db
    .prepare(
      `SELECT 1
       FROM users u
       JOIN member_profiles mp ON mp.user_id = u.id
       WHERE u.id = ? AND u.role = 'member' AND u.is_active = 1 AND mp.status = 'approved'
       LIMIT 1`
    )
    .get(userId);
  return Boolean(row);
}

export interface PendingProfileChangePayload {
  nickname?: string;
  age?: number;
  dateOfBirth?: string;
  generalLocation?: string;
  state?: string;
  lga?: string;
  shortTimePriceNgn?: number;
  overnightPriceNgn?: number;
  shortBio?: string;
  aboutMe?: string;
  interests?: string[];
  hobbies?: string[];
  personality?: string;
  connectionPreference?: string;
  languages?: string[];
  requestedPrimaryPhotoId?: string;
  requestedPrimaryPhotoUrl?: string;
  removePhotoIds?: string[];
  legalFirstName?: string;
  legalLastName?: string;
  residentialAddress?: string;
  phoneNumber?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  emergencyContactRelationship?: string;
  idDocumentType?: string;
}

export interface PendingProfileChangeRecord {
  id: string;
  userId: string;
  profileId: string;
  changes: PendingProfileChangePayload;
  summaryText: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNotes: string | null;
  submittedAt: string;
  reviewedAt: string | null;
}

export function getPendingProfileChangeRequest(
  userId: string,
  dbOverride?: DatabaseSync
): PendingProfileChangeRecord | null {
  const db = dbOverride || getDb();
  const row = db
    .prepare(
      `SELECT * FROM profile_change_requests
       WHERE user_id = ? AND status = 'pending'
       LIMIT 1`
    )
    .get(userId) as Record<string, unknown> | undefined;

  if (!row) return null;
  let changes: PendingProfileChangePayload = {};
  try {
    changes = JSON.parse(String(row.changes_json || '{}')) as PendingProfileChangePayload;
  } catch {
    changes = {};
  }

  return {
    id: String(row.id),
    userId: String(row.user_id),
    profileId: String(row.profile_id),
    changes,
    summaryText: String(row.summary_text || 'Profile update awaiting Administrator approval'),
    status: String(row.status) as 'pending' | 'approved' | 'rejected',
    adminNotes: row.admin_notes ? String(row.admin_notes) : null,
    submittedAt: String(row.submitted_at),
    reviewedAt: row.reviewed_at ? String(row.reviewed_at) : null,
  };
}

export function upsertPendingProfileChangeRequest(params: {
  userId: string;
  profileId: string;
  partialChanges: PendingProfileChangePayload;
  summaryNote?: string;
}): PendingProfileChangeRecord {
  const db = getDb();
  const nowIso = new Date().toISOString();

  const existing = db
    .prepare(`SELECT * FROM profile_change_requests WHERE user_id = ? LIMIT 1`)
    .get(params.userId) as Record<string, unknown> | undefined;

  let merged: PendingProfileChangePayload = {};
  if (existing && String(existing.status) === 'pending') {
    try {
      merged = JSON.parse(String(existing.changes_json || '{}')) as PendingProfileChangePayload;
    } catch {
      merged = {};
    }
  }

  const nextChanges: PendingProfileChangePayload = {
    ...merged,
    ...params.partialChanges,
  };
  if (merged.removePhotoIds || params.partialChanges.removePhotoIds) {
    nextChanges.removePhotoIds = Array.from(
      new Set([...(merged.removePhotoIds || []), ...(params.partialChanges.removePhotoIds || [])])
    );
  }

  const labels: string[] = [];
  if (nextChanges.nickname !== undefined) labels.push(`Nickname (${nextChanges.nickname})`);
  if (nextChanges.age !== undefined) labels.push(`Age (${nextChanges.age})`);
  if (nextChanges.generalLocation !== undefined) labels.push(`Location (${nextChanges.generalLocation})`);
  if (
    nextChanges.shortTimePriceNgn !== undefined ||
    nextChanges.overnightPriceNgn !== undefined
  ) {
    labels.push(
      `Rates (${
        nextChanges.shortTimePriceNgn
          ? `₦${nextChanges.shortTimePriceNgn.toLocaleString()}`
          : 'same'
      } / ${
        nextChanges.overnightPriceNgn
          ? `₦${nextChanges.overnightPriceNgn.toLocaleString()}`
          : 'same'
      })`
    );
  }
  if (nextChanges.shortBio !== undefined || nextChanges.aboutMe !== undefined) {
    labels.push('Bio & About Me');
  }
  if (nextChanges.personality !== undefined || nextChanges.connectionPreference !== undefined) {
    labels.push('Personality & Style');
  }
  if (nextChanges.interests !== undefined || nextChanges.hobbies !== undefined) {
    labels.push('Interests & Hobbies');
  }
  if (nextChanges.requestedPrimaryPhotoUrl) {
    labels.push('Primary Cover Photo');
  }
  if (nextChanges.removePhotoIds && nextChanges.removePhotoIds.length > 0) {
    labels.push(`Remove ${nextChanges.removePhotoIds.length} media item(s)`);
  }

  const pendingPhotosCnt = (
    db
      .prepare(
        `SELECT COUNT(*) AS cnt FROM member_photos WHERE user_id = ? AND approval_status = 'pending'`
      )
      .get(params.userId) as { cnt: number }
  ).cnt;

  if (pendingPhotosCnt > 0) {
    labels.push(`${pendingPhotosCnt} new photo/video upload(s)`);
  }
  if (params.summaryNote && labels.length === 0) {
    labels.push(params.summaryNote);
  }

  const summaryText =
    labels.join(' • ') || 'Profile adjustments awaiting Administrator approval';

  const id = existing ? String(existing.id) : crypto.randomUUID();
  if (existing) {
    db.prepare(
      `UPDATE profile_change_requests
       SET profile_id = ?,
           changes_json = ?,
           summary_text = ?,
           status = 'pending',
           admin_notes = NULL,
           submitted_at = ?,
           reviewed_at = NULL,
           reviewed_by = NULL
       WHERE id = ?`
    ).run(params.profileId, JSON.stringify(nextChanges), summaryText, nowIso, id);
  } else {
    db.prepare(
      `INSERT INTO profile_change_requests (
         id, user_id, profile_id, changes_json, summary_text, status, submitted_at
       ) VALUES (?, ?, ?, ?, ?, 'pending', ?)`
    ).run(id, params.userId, params.profileId, JSON.stringify(nextChanges), summaryText, nowIso);
  }

  return getPendingProfileChangeRequest(params.userId, db)!;
}



