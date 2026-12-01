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
  AgentSupportMessage,
  ApprovedEmailRecord,
  BookingPaymentOption,
  LocationItem,
  PaymentRecord,
  PlatformSettings,
  PrivateMemberDetails,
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

  const memCols = db.prepare(`PRAGMA table_info(memberships)`).all() as Array<{ name: string }>;
  if (!memCols.some((c) => c.name === 'capture_strikes')) {
    db.exec(`ALTER TABLE memberships ADD COLUMN capture_strikes INTEGER NOT NULL DEFAULT 0;`);
  }
}

function seedDatabaseIfNeeded(db: DatabaseSync) {
  const existingAdmin = db.prepare(`SELECT COUNT(*) AS cnt FROM admin_users`).get() as {
    cnt: number;
  };
  if (existingAdmin.cnt > 0) {
    return;
  }

  const now = new Date();
  const nowIso = now.toISOString();

  // 1. Bootstrap Administrator (deterministic ID for multi-instance serverless consistency)
  const adminEmail = (process.env.INITIAL_ADMIN_EMAIL || 'admin@myrose.ng').toLowerCase().trim();
  const adminPass = process.env.INITIAL_ADMIN_PASSWORD || 'MyRoseAdmin!2026';
  const adminName = process.env.INITIAL_ADMIN_NAME || 'My Rose Administrator';
  const adminId = 'usr-admin-myrose-001';

  db.prepare(
    `INSERT INTO users (id, email, password_hash, full_name, role, gender, date_of_birth, preferred_location, email_verified, age_verified, age_verified_at, is_active, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'admin', 'Prefer not to say', '1992-04-12', 'Uyo, Akwa Ibom', 1, 1, ?, 1, ?, ?)`
  ).run(adminId, adminEmail, hashPassword(adminPass), adminName, nowIso, nowIso, nowIso);

  db.prepare(
    `INSERT INTO admin_users (id, user_id, role_level, is_active, created_at)
     VALUES (?, ?, 'super_admin', 1, ?)`
  ).run(crypto.randomUUID(), adminId, nowIso);

  // 2. Configurable Platform Settings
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

  // 3. Seed Locations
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

  // 4. Seed Curated Approved Female Members across Akwa Ibom State
  const seededMembers = [
    {
      email: 'imaobong.member@myrose.ng',
      legalFirst: 'Imaobong',
      legalLast: 'Bassey',
      nickname: 'Imaobong',
      dob: '2001-05-14',
      age: 25,
      town: 'Uyo, Akwa Ibom',
      state: 'Akwa Ibom',
      lga: 'Uyo',
      address: '14 Shelter Afrique Extension, Uyo, Akwa Ibom State',
      phone: '+2348034110921',
      emergencyName: 'Ekaette Bassey',
      emergencyPhone: '+2348029104412',
      emergencyRel: 'Sister',
      shortBio:
        'Interior stylist & warm conversationalist in Uyo who loves quiet jazz evenings, fine dining, and thoughtful company.',
      aboutMe:
        'Born and raised in Uyo, I spend my weekdays curating warm interior spaces and my weekends discovering cosy cafes, reading African fiction, or enjoying relaxed evening conversations. I appreciate kindness, emotional maturity, good humour, and genuine intention.',
      interests: ['Fine Dining', 'Interior Design', 'Live Jazz', 'Travel', 'Literature'],
      hobbies: ['Cafe Hopping', 'Cooking Afang & Seafood', 'Photography', 'Evening Walks'],
      personality: 'Warm, poised, attentive, and effortlessly easy to talk to.',
      connectionPreference: 'Romantic Dating & Meaningful Companionship',
      languages: ['English', 'Ibibio'],
      photos: ['/images/profiles/imaobong-1.jpg', '/images/profiles/imaobong-2.jpg'],
      shortTimePriceNgn: 35000,
      overnightPriceNgn: 120000,
      bookedHours: null as number | null,
      approvedDaysAgo: 1,
    },
    {
      email: 'emem.member@myrose.ng',
      legalFirst: 'Emem',
      legalLast: 'Udoh',
      nickname: 'Emem',
      dob: '1999-08-22',
      age: 27,
      town: 'Eket, Akwa Ibom',
      state: 'Akwa Ibom',
      lga: 'Eket',
      address: '8 Grace Bill Road Residential Estate, Eket, Akwa Ibom State',
      phone: '+2348062291834',
      emergencyName: 'Anietie Udoh',
      emergencyPhone: '+2348057721903',
      emergencyRel: 'Brother',
      shortBio:
        'Curator & creative entrepreneur in Eket drawn to contemporary art, coastal getaways, and authentic connection.',
      aboutMe:
        'I run a boutique lifestyle studio in Eket and split my free time between art exhibitions in Uyo and breezy afternoons near the coast. I value honesty, respect, stimulating conversation, and someone who enjoys celebrating the finer quiet moments of life.',
      interests: ['Contemporary Art', 'Entrepreneurship', 'Wine Tasting', 'Coastal Travel'],
      hobbies: ['Painting', 'Gallery Visits', 'Yoga', 'Hosting Dinner Evenings'],
      personality: 'Graceful, articulate, perceptive, and grounded.',
      connectionPreference: 'Serious Relationship & Cultured Social Discovery',
      languages: ['English', 'Ibibio', 'French'],
      photos: ['/images/profiles/emem-1.jpg', '/images/profiles/emem-2.jpg'],
      shortTimePriceNgn: 30000,
      overnightPriceNgn: 90000,
      bookedHours: null as number | null,
      approvedDaysAgo: 2,
    },
    {
      email: 'idara.member@myrose.ng',
      legalFirst: 'Idara',
      legalLast: 'Ekong',
      nickname: 'Idara',
      dob: '2002-02-19',
      age: 24,
      town: 'Ibeno, Akwa Ibom',
      state: 'Akwa Ibom',
      lga: 'Ibeno',
      address: '22 Waterside Crescent, Mkpanak, Ibeno, Akwa Ibom State',
      phone: '+2348135502918',
      emergencyName: 'comfort Ekong',
      emergencyPhone: '+2348038841205',
      emergencyRel: 'Mother',
      shortBio:
        'Hospitality coordinator near Ibeno Beach with a radiant smile, love for ocean sunsets, and spontaneous weekend drives.',
      aboutMe:
        'Living close to the Atlantic shoreline in Ibeno has given me a calm, sunny outlook on life. Whether it is watching the tide come in at golden hour, enjoying grilled fish with great music, or exploring Uyo for the weekend, I bring warmth and genuine presence.',
      interests: ['Beach Walks', 'Hospitality', 'Afrobeats & Soul', 'Travel', 'Wellness'],
      hobbies: ['Sunset Strolls', 'Swimming', 'Baking', 'Board Games'],
      personality: 'Playful, affectionate, serene, and sincere.',
      connectionPreference: 'Romantic Dating & Weekend Companionship',
      languages: ['English', 'Ibibio', 'Pidgin'],
      photos: ['/images/profiles/idara-1.jpg'],
      shortTimePriceNgn: 25000,
      overnightPriceNgn: 70000,
      bookedHours: 2 as number | null,
      approvedDaysAgo: 3,
    },
    {
      email: 'nsikak.member@myrose.ng',
      legalFirst: 'Nsikak',
      legalLast: 'Akpan',
      nickname: 'Nsikak',
      dob: '1997-09-09',
      age: 29,
      town: 'Ikot Ekpene, Akwa Ibom',
      state: 'Akwa Ibom',
      lga: 'Ikot Ekpene',
      address: '5 Raffia City GRA Phase 2, Ikot Ekpene, Akwa Ibom State',
      phone: '+2348091147823',
      emergencyName: 'Ubong Akpan',
      emergencyPhone: '+2348083329011',
      emergencyRel: 'Brother',
      shortBio:
        'Pharmacist in Ikot Ekpene with an appreciation for refined evenings, intelligent wit, and intentional romance.',
      aboutMe:
        'As a healthcare professional in Ikot Ekpene, my days are structured and purposeful, so I cherish unhurried evenings with someone genuinely kind and accomplished. I enjoy live highlife and soul music, great restaurants in Uyo, and meaningful one-on-one conversation.',
      interests: ['Wellness', 'Fine Dining', 'Live Music', 'Current Affairs', 'Cinema'],
      hobbies: ['Reading Biographies', 'Pilates', 'Perfume Collecting', 'Road Trips'],
      personality: 'Composed, witty, compassionate, and discerning.',
      connectionPreference: 'Intentional Dating & Long-Term Partnership',
      languages: ['English', 'Annang', 'Ibibio'],
      photos: ['/images/profiles/nsikak-1.jpg'],
      shortTimePriceNgn: 35000,
      overnightPriceNgn: 100000,
      bookedHours: null as number | null,
      approvedDaysAgo: 4,
    },
    {
      email: 'mfoniso.member@myrose.ng',
      legalFirst: 'Mfoniso',
      legalLast: 'Etim',
      nickname: 'Mfoniso',
      dob: '2003-06-30',
      age: 23,
      town: 'Oron, Akwa Ibom',
      state: 'Akwa Ibom',
      lga: 'Oron',
      address: '11 Oron Road Civic Close, Oron, Akwa Ibom State',
      phone: '+2347064419820',
      emergencyName: 'Arit Etim',
      emergencyPhone: '+2348026198432',
      emergencyRel: 'Aunt',
      shortBio:
        'Literature graduate & culinary enthusiast in Oron who adores riverside breezes, poetry, and heartfelt laughter.',
      aboutMe:
        'I am gentle-natured, curious, and happiest over a slow cup of spiced tea or a thoughtfully prepared meal. Oron’s rich maritime heritage shaped my love for seafood gastronomy and storytelling. Looking to meet respectful, gentlemanly company.',
      interests: ['Culinary Arts', 'Poetry', 'Cultural Heritage', 'Botanical Gardens'],
      hobbies: ['Journaling', 'Seafood Gastronomy', 'Acoustic Music', 'Nature Walks'],
      personality: 'Gentle, observant, romantic, and cheerful.',
      connectionPreference: 'Social Discovery & Romantic Companionship',
      languages: ['English', 'Oron', 'Efik'],
      photos: ['/images/profiles/mfoniso-1.jpg'],
      shortTimePriceNgn: 40000,
      overnightPriceNgn: 150000,
      bookedHours: null as number | null,
      approvedDaysAgo: 5,
    },
    {
      email: 'edidiong.member@myrose.ng',
      legalFirst: 'Edidiong',
      legalLast: 'Inyang',
      nickname: 'Edidiong',
      dob: '2000-01-17',
      age: 26,
      town: 'Abak, Akwa Ibom',
      state: 'Akwa Ibom',
      lga: 'Abak',
      address: '19 Ikot Okoro Road Layout, Abak, Akwa Ibom State',
      phone: '+2348149920314',
      emergencyName: 'Iniobong Inyang',
      emergencyPhone: '+2348035518290',
      emergencyRel: 'Father',
      shortBio:
        'Fashion consultant connecting Abak and Uyo — effortlessly stylish, warm-hearted, and drawn to ambitious minds.',
      aboutMe:
        'Style for me is quiet confidence and grace. I split my week between Abak and Uyo consulting for bespoke tailoring clients. Outside work, I love cinema nights, exploring new lounges, fitness routines, and building genuine rapport with respectful men.',
      interests: ['Bespoke Fashion', 'Fitness', 'Cinema', 'Travel', 'Deep Conversation'],
      hobbies: ['Sketching Designs', 'Tennis', 'Trying New Lounges', 'Podcasts'],
      personality: 'Confident, gracious, vibrant, and loyal.',
      connectionPreference: 'Romantic Dating & Genuine Companionship',
      languages: ['English', 'Annang', 'Ibibio'],
      photos: ['/images/profiles/edidiong-1.jpg'],
      shortTimePriceNgn: 30000,
      overnightPriceNgn: 110000,
      bookedHours: null as number | null,
      approvedDaysAgo: 6,
    },
  ];

  const memberDefaultPasswordHash = hashPassword('MemberRose!2026');

  for (const m of seededMembers) {
    const slug = m.nickname.toLowerCase().replace(/[^a-z0-9]/g, '');
    const userId = `usr-member-${slug}`;
    const profileId = `prf-rose-${slug}`;
    const approvedTime = new Date(now.getTime() - m.approvedDaysAgo * 86_400_000).toISOString();

    db.prepare(
      `INSERT INTO users (id, email, password_hash, full_name, role, gender, date_of_birth, preferred_location, email_verified, age_verified, age_verified_at, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'member', 'Female', ?, ?, 1, 1, ?, 1, ?, ?)`
    ).run(
      userId,
      m.email,
      memberDefaultPasswordHash,
      `${m.legalFirst} ${m.legalLast}`,
      m.dob,
      m.town,
      approvedTime,
      approvedTime,
      approvedTime
    );

    db.prepare(
      `INSERT INTO approved_emails (id, email, notes, status, added_by, used_by_user_id, used_at, created_at)
       VALUES (?, ?, 'Verified Akwa Ibom founding member', 'registered', ?, ?, ?, ?)`
    ).run(crypto.randomUUID(), m.email, adminId, userId, approvedTime, approvedTime);

    const seededBookedUntil = m.bookedHours
      ? new Date(now.getTime() + m.bookedHours * 3_600_000).toISOString()
      : null;

    db.prepare(
      `INSERT INTO member_profiles (
         id, user_id, nickname, age, general_location, state, lga,
         price_tag_ngn, short_time_price_ngn, overnight_price_ngn,
         availability_status, booked_hours, booked_at, booked_until, views_count,
         short_bio, about_me, interests_json, hobbies_json, personality,
         connection_preference, languages_json, primary_photo_url,
         is_verified, status, approved_at, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'approved', ?, ?, ?)`
    ).run(
      profileId,
      userId,
      m.nickname,
      m.age,
      m.town,
      m.state,
      m.lga,
      m.shortTimePriceNgn,
      m.shortTimePriceNgn,
      m.overnightPriceNgn,
      m.bookedHours ? 'booked' : 'available',
      m.bookedHours,
      m.bookedHours ? nowIso : null,
      seededBookedUntil,
      118 + m.approvedDaysAgo * 29,
      m.shortBio,
      m.aboutMe,
      JSON.stringify(m.interests),
      JSON.stringify(m.hobbies),
      m.personality,
      m.connectionPreference,
      JSON.stringify(m.languages),
      m.photos[0],
      approvedTime,
      approvedTime,
      approvedTime
    );

    db.prepare(
      `INSERT INTO private_member_details (
         id, user_id, legal_first_name, legal_last_name, date_of_birth,
         residential_address, phone_number, emergency_contact_name,
         emergency_contact_phone, emergency_contact_relationship,
         id_document_type, id_document_storage_path,
         consent_accurate_info, consent_age_18, consent_profile_review,
         consent_display_photos, consent_display_public_info, consent_terms_privacy,
         consented_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'National ID (NIN)', 'verified-on-file', 1, 1, 1, 1, 1, 1, ?, ?)`
    ).run(
      crypto.randomUUID(),
      userId,
      m.legalFirst,
      m.legalLast,
      m.dob,
      m.address,
      m.phone,
      m.emergencyName,
      m.emergencyPhone,
      m.emergencyRel,
      approvedTime,
      approvedTime
    );

    m.photos.forEach((photoUrl, idx) => {
      db.prepare(
        `INSERT INTO member_photos (id, user_id, profile_id, photo_url, is_primary, approval_status, display_order, created_at)
         VALUES (?, ?, ?, ?, ?, 'approved', ?, ?)`
      ).run(crypto.randomUUID(), userId, profileId, photoUrl, idx === 0 ? 1 : 0, idx, approvedTime);
    });

    db.prepare(
      `INSERT INTO profile_applications (
         id, user_id, profile_id, status, draft_json, admin_notes,
         reviewed_by, submitted_at, reviewed_at, last_saved_at, created_at, updated_at
       ) VALUES (?, ?, ?, 'approved', '{}', 'Identity & photographs verified in Uyo.', ?, ?, ?, ?, ?, ?)`
    ).run(
      crypto.randomUUID(),
      userId,
      profileId,
      adminId,
      approvedTime,
      approvedTime,
      approvedTime,
      approvedTime,
      approvedTime
    );
  }

  // 5. Seed 1 Pending Review Application so Admin Moderation Queue is immediately testable
  const pendingUserId = 'usr-member-utomobong';
  const pendingProfileId = 'prf-rose-utomobong';
  const pendingSubmittedAt = new Date(now.getTime() - 4 * 3_600_000).toISOString();

  db.prepare(
    `INSERT INTO users (id, email, password_hash, full_name, role, gender, date_of_birth, preferred_location, email_verified, age_verified, age_verified_at, is_active, created_at, updated_at)
     VALUES (?, 'utomobong.applicant@myrose.ng', ?, 'Utomobong Essien', 'member', 'Female', '2001-11-03', 'Etinan, Akwa Ibom', 1, 1, ?, 1, ?, ?)`
  ).run(pendingUserId, memberDefaultPasswordHash, pendingSubmittedAt, pendingSubmittedAt, pendingSubmittedAt);

  db.prepare(
    `INSERT INTO approved_emails (id, email, notes, status, added_by, used_by_user_id, used_at, created_at)
     VALUES (?, 'utomobong.applicant@myrose.ng', 'Referred from Etinan lounge showcase', 'registered', ?, ?, ?, ?)`
  ).run(crypto.randomUUID(), adminId, pendingUserId, pendingSubmittedAt, pendingSubmittedAt);

  db.prepare(
    `INSERT INTO member_profiles (
       id, user_id, nickname, age, general_location, state, lga,
       short_bio, about_me, interests_json, hobbies_json, personality,
       connection_preference, languages_json, primary_photo_url,
       is_verified, status, approved_at, created_at, updated_at
     ) VALUES (?, ?, 'Utomobong', 25, 'Etinan, Akwa Ibom', 'Akwa Ibom', 'Etinan',
       'Event planner in Etinan & Uyo with a bright spirit and love for cultural gatherings.',
       'I organise intimate milestone celebrations across Akwa Ibom and enjoy meeting thoughtful, respectful men for genuine companionship and relaxed dinners.',
       ?, ?, 'Warm, organised, expressive, and gracious.',
       'Romantic Dating & Social Companionship', ?, '/images/profiles/imaobong-2.jpg',
       0, 'pending_review', NULL, ?, ?)`
  ).run(
    pendingProfileId,
    pendingUserId,
    JSON.stringify(['Event Curation', 'Fine Dining', 'Music', 'Travel']),
    JSON.stringify(['Decorating', 'Dancing', 'Cooking']),
    JSON.stringify(['English', 'Ibibio']),
    pendingSubmittedAt,
    pendingSubmittedAt
  );

  db.prepare(
    `INSERT INTO private_member_details (
       id, user_id, legal_first_name, legal_last_name, date_of_birth,
       residential_address, phone_number, emergency_contact_name,
       emergency_contact_phone, emergency_contact_relationship,
       id_document_type, id_document_storage_path,
       consent_accurate_info, consent_age_18, consent_profile_review,
       consent_display_photos, consent_display_public_info, consent_terms_privacy,
       consented_at, updated_at
     ) VALUES (?, ?, 'Utomobong', 'Essien', '2001-11-03',
       '7 Secretariat Road, Etinan, Akwa Ibom State', '+2348073190442',
       'Mfon Essien', '+2348025519087', 'Sister',
       'Voter Card (PVC)', 'verified-on-file',
       1, 1, 1, 1, 1, 1, ?, ?)`
  ).run(crypto.randomUUID(), pendingUserId, pendingSubmittedAt, pendingSubmittedAt);

  db.prepare(
    `INSERT INTO member_photos (id, user_id, profile_id, photo_url, is_primary, approval_status, display_order, created_at)
     VALUES (?, ?, ?, '/images/profiles/imaobong-2.jpg', 1, 'pending', 0, ?)`
  ).run(crypto.randomUUID(), pendingUserId, pendingProfileId, pendingSubmittedAt);

  db.prepare(
    `INSERT INTO profile_applications (
       id, user_id, profile_id, status, draft_json, submitted_at, last_saved_at, created_at, updated_at
     ) VALUES (?, ?, ?, 'pending_review', '{}', ?, ?, ?, ?)`
  ).run(
    crypto.randomUUID(),
    pendingUserId,
    pendingProfileId,
    pendingSubmittedAt,
    pendingSubmittedAt,
    pendingSubmittedAt,
    pendingSubmittedAt
  );

  // 6. Seed 2 Pre-Approved Unused Female Member Emails (Awaiting Registration)
  const unusedInvites = [
    { email: 'invite.rose@myrose.ng', notes: 'Pre-approved female candidate — Uyo' },
    { email: 'saviour.uyo@myrose.ng', notes: 'Pre-approved female candidate — Eket' },
  ];
  for (const inv of unusedInvites) {
    db.prepare(
      `INSERT INTO approved_emails (id, email, notes, status, added_by, created_at)
       VALUES (?, ?, ?, 'awaiting_registration', ?, ?)`
    ).run(crypto.randomUUID(), inv.email, inv.notes, adminId, nowIso);
  }

  // 7. Seed Demo Customers & Verified Historical Transactions so Analytics Charts & History are populated
  const demoCustomers = [
    {
      email: 'ekanem.customer@myrose.ng',
      name: 'Ekanem Obot',
      loc: 'Uyo, Akwa Ibom',
      activePass: true,
      daysAgo: 0,
    },
    {
      email: 'chidi.ph@myrose.ng',
      name: 'Chidi Nwosu',
      loc: 'Port Harcourt, Rivers',
      activePass: false,
      daysAgo: 2,
    },
    {
      email: 'udo.eket@myrose.ng',
      name: 'Udoette Archibong',
      loc: 'Eket, Akwa Ibom',
      activePass: false,
      daysAgo: 4,
    },
  ];

  const custPassHash = hashPassword('CustomerRose!2026');
  demoCustomers.forEach((c, idx) => {
    const custId = `usr-customer-demo-00${idx + 1}`;
    const createdTime = new Date(now.getTime() - (c.daysAgo + 1) * 86_400_000).toISOString();
    db.prepare(
      `INSERT INTO users (id, email, password_hash, full_name, role, gender, date_of_birth, preferred_location, email_verified, age_verified, age_verified_at, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'customer', 'Male', '1993-07-18', ?, 1, 1, ?, 1, ?, ?)`
    ).run(custId, c.email, custPassHash, c.name, c.loc, createdTime, createdTime, createdTime);

    const paidAtDate = c.activePass
      ? new Date(now.getTime() - 3 * 3_600_000) // 3 hours ago -> 21 hours remaining!
      : new Date(now.getTime() - c.daysAgo * 86_400_000 - 6 * 3_600_000);
    const expiresAtDate = new Date(paidAtDate.getTime() + 24 * 3_600_000);
    const paymentId = crypto.randomUUID();
    const ref = `MR-SEED-00${idx + 1}`;

    db.prepare(
      `INSERT INTO payments (id, user_id, reference, amount_ngn, amount_kobo, currency, channel, provider, status, gateway_settled, verified_at, created_at)
       VALUES (?, ?, ?, 3000, 300000, 'NGN', 'card', 'paystack', 'success', 1, ?, ?)`
    ).run(paymentId, custId, ref, paidAtDate.toISOString(), paidAtDate.toISOString());

    db.prepare(
      `INSERT INTO memberships (id, user_id, payment_id, starts_at, expires_at, duration_hours, status, created_at)
       VALUES (?, ?, ?, ?, ?, 24, ?, ?)`
    ).run(
      crypto.randomUUID(),
      custId,
      paymentId,
      paidAtDate.toISOString(),
      expiresAtDate.toISOString(),
      c.activePass ? 'active' : 'expired',
      paidAtDate.toISOString()
    );
  });

  db.prepare(
    `INSERT INTO audit_logs (id, admin_user_id, action, target_type, target_id, details_json, created_at)
     VALUES (?, ?, 'platform_bootstrapped', 'system', 'initial', ?, ?)`
  ).run(
    crypto.randomUUID(),
    adminId,
    JSON.stringify({ market: 'Akwa Ibom, Nigeria', seededProfiles: 6 }),
    nowIso
  );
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
export function listApprovedPublicProfiles(options?: {
  viewerUserId?: string;
  search?: string;
  location?: string;
  minAge?: number;
  maxAge?: number;
  interest?: string;
  sortBy?: 'recent' | 'age_asc' | 'age_desc' | 'location';
  preferredLocation?: string;
}): PublicMemberProfile[] {
  const db = getDb();
  expireElapsedMemberBookings(db);
  const conditions: string[] = [`mp.status = 'approved'`, `u.is_active = 1`];
  const params: Array<string | number> = [];

  if (options?.viewerUserId) {
    conditions.push(
      `mp.id NOT IN (SELECT blocked_profile_id FROM user_blocks WHERE blocker_user_id = ?)`
    );
    params.push(options.viewerUserId);
  }

  if (options?.search && options.search.trim()) {
    conditions.push(`LOWER(mp.nickname) LIKE ?`);
    params.push(`%${options.search.trim().toLowerCase()}%`);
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

  let orderClause = `mp.approved_at DESC, mp.created_at DESC`;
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
    `SELECT id, photo_url, media_type, file_size_bytes, is_primary, approval_status, display_order
     FROM member_photos
     WHERE profile_id = ? AND approval_status = 'approved'
     ORDER BY is_primary DESC, display_order ASC`
  );

  return rows.map((row) => {
    const profileId = String(row.id);
    const photos = (photoStmt.all(profileId) as Array<Record<string, unknown>>).map((p) => ({
      id: String(p.id),
      photoUrl: String(p.photo_url),
      mediaType: (p.media_type === 'video' ? 'video' : 'image') as 'image' | 'video',
      fileSizeBytes: Number(p.file_size_bytes || 0),
      isPrimary: Number(p.is_primary) === 1,
      approvalStatus: String(p.approval_status) as PublicPhoto['approvalStatus'],
      displayOrder: Number(p.display_order),
    }));
    const firstImage = photos.find((p) => p.mediaType !== 'video');
    const shortTimePriceNgn = clampShortTimePrice(row.short_time_price_ngn ?? row.price_tag_ngn);
    const overnightPriceNgn = clampOvernightPrice(row.overnight_price_ngn);
    const liveAvail = getLiveRoseAvailability({
      availabilityStatus: row.availability_status ? String(row.availability_status) : 'available',
      bookedHours: row.booked_hours !== null && row.booked_hours !== undefined ? Number(row.booked_hours) : null,
      bookedAt: row.booked_at ? String(row.booked_at) : null,
      bookedUntil: row.booked_until ? String(row.booked_until) : null,
    });

    return {
      id: profileId,
      userId: String(row.user_id),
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
      primaryPhotoUrl: firstImage?.photoUrl || String(row.primary_photo_url),
      galleryPhotos: photos,
      isVerified: Number(row.is_verified) === 1,
      status: 'approved',
      approvedAt: row.approved_at ? String(row.approved_at) : null,
    };
  });
}

export function getApprovedPublicProfileById(
  profileId: string,
  viewerUserId?: string
): (PublicMemberProfile & { isBlockedByViewer: boolean }) | null {
  const db = getDb();
  expireElapsedMemberBookings(db);
  const row = db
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
    .get(profileId) as Record<string, unknown> | undefined;

  if (!row) return null;

  const photos = (
    db
      .prepare(
        `SELECT id, photo_url, media_type, file_size_bytes, is_primary, approval_status, display_order
         FROM member_photos
         WHERE profile_id = ? AND approval_status = 'approved'
         ORDER BY is_primary DESC, display_order ASC`
      )
      .all(profileId) as Array<Record<string, unknown>>
  ).map((p) => ({
    id: String(p.id),
    photoUrl: String(p.photo_url),
    mediaType: (p.media_type === 'video' ? 'video' : 'image') as 'image' | 'video',
    fileSizeBytes: Number(p.file_size_bytes || 0),
    isPrimary: Number(p.is_primary) === 1,
    approvalStatus: String(p.approval_status) as PublicPhoto['approvalStatus'],
    displayOrder: Number(p.display_order),
  }));
  const firstImage = photos.find((p) => p.mediaType !== 'video');

  let isBlockedByViewer = false;
  if (viewerUserId) {
    const blk = db
      .prepare(
        `SELECT 1 FROM user_blocks WHERE blocker_user_id = ? AND blocked_profile_id = ?`
      )
      .get(viewerUserId, profileId);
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

  return {
    id: String(row.id),
    userId: String(row.user_id),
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
    primaryPhotoUrl: firstImage?.photoUrl || String(row.primary_photo_url),
    galleryPhotos: photos,
    isVerified: Number(row.is_verified) === 1,
    status: 'approved',
    approvedAt: row.approved_at ? String(row.approved_at) : null,
    isBlockedByViewer,
  };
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
  const rows = db
    .prepare(
      `SELECT ae.*, u.email AS added_by_email
       FROM approved_emails ae
       LEFT JOIN users u ON u.id = ae.added_by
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


