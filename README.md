# MY ROSE — Premium Adult Social Discovery PWA

**Discover. Connect. Find Your Rose.**

MY ROSE is a mobile-first, installable Progressive Web Application (PWA) built for adult-only (18+) dating, social discovery, and respectful companionship with **Akwa Ibom State, Nigeria** (`Uyo`, `Eket`, `Ikot Ekpene`, `Oron`, `Abak`, `Etinan`, `Itu`, `Ikot Abasi`, `Mkpat Enin`, `Ibeno`, and nationwide cities) as its primary market.

---

## Core Architecture & Security Highlights

- **Framework**: Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS
- **Database & Persistence**:
  - **Supabase PostgreSQL + Row Level Security (RLS)**: Full DDL + strict RLS policies in `supabase/migrations/0001_myrose_complete_schema.sql` covering all 13 core tables (`users`, `approved_emails`, `member_profiles`, `private_member_details`, `member_photos`, `profile_applications`, `memberships`, `payments`, `locations`, `admin_users`, `notifications`, `audit_logs`, `reports`) plus `platform_settings` and `user_blocks`.
  - **Embedded SQLite Runtime (`node:sqlite`)**: Works out-of-the-box with ACID transactions, WAL mode, and seeded Akwa Ibom profiles for immediate local and live-preview execution.
- **Strict Privacy Isolation**:
  - Female members' legal names, residential addresses, private phone numbers, emergency contacts, and government ID documents are isolated in `private_member_details` and restricted storage (`/api/admin/private-document/[userId]`). Customers can never query or view private records.
- **24-Hour Rolling Daily Membership & Paystack NGN Integration**:
  - Prices, duration, promotional copy, availability toggle, and administrator alert email are live-configurable in `/admin/payments`.
  - Server-side payment initialization (`/api/payments/initialize`), verification (`/api/payments/verify`), HMAC-SHA512 webhook (`/api/webhooks/paystack`), duplicate-payment prevention, and exact 24-hour expiration from verified payment confirmation.
- **Pre-Approved Female Member Curation**:
  - Registration is restricted to email addresses added by an administrator in `/admin/approved-emails`.
  - 4-Section Application Form (`/member/application`) with automatic draft progress saving, real-time age calculation, photo & private ID uploads, explicit consent verification, and full moderation workflow (`Awaiting registration`, `Draft`, `Pending review`, `Corrections requested`, `Approved`, `Rejected`, `Suspended`).
- **Installable PWA**:
  - Custom manifest (`/manifest.webmanifest`), Service Worker (`/sw.js`), offline fallback (`/offline`), home-screen install prompt, standalone display mode, and mobile bottom navigation.

---

## Getting Started

```bash
cp .env.example .env.local
npm install
npm run dev
```

### Production Environment Variables (`.env.local` / Vercel)

| Variable | Description |
| --- | --- |
| `SESSION_SECRET` | 64+ character cryptographic HMAC secret |
| `INITIAL_ADMIN_EMAIL` | Initial administrator email (default: `admin@myrose.ng`) |
| `INITIAL_ADMIN_PASSWORD` | Initial administrator password |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anonymous public key |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase server-only service role key |
| `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY` | Paystack public key (`pk_live_...` / `pk_test_...`) |
| `PAYSTACK_SECRET_KEY` | Paystack server secret key (`sk_live_...` / `sk_test_...`) |
| `RESEND_API_KEY` | Resend API key for transactional email delivery |
| `EMAIL_FROM` | Verified sender address (`My Rose <notifications@myrose.ng>`) |
