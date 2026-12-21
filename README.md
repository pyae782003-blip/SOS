# NEARLY – Global Personal Safety & Live Location Sharing Platform

**Stay Close, Stay Safe.**  
*အဝေးမှာရှိနေပေမဲ့ အနီးမှာရှိသလို လုံခြုံစိတ်ချစေမယ်။*

NEARLY is a bilingual (**Myanmar `my` & English `en`**) global personal safety, real-time location sharing, and Emergency SOS web application & backend built with **Next.js (App Router), React, TypeScript, Tailwind CSS, Leaflet/OpenStreetMap**, **Netlify Database (Managed PostgreSQL via `@netlify/database`)** for cloud deploys, and a zero-config local SQLite fallback (`node:sqlite`) for local development.

---

## Quick Start

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Pre-Seeded Demo Accounts (Bangkok ↔ Yangon)

The local SQLite database (`./data/nearly.db`) automatically seeds an active international connection so you can test live tracking and real-time Emergency SOS alarms right away (try opening two browser windows — e.g. normal + incognito):

| Role | Name | Email | Password | Default Language | Location |
|---|---|---|---|---|---|
| User | Ko Aung (ကိုအောင်) | `aung@nearly.app` | `Nearly123!` | Myanmar (`my`) | Bangkok, Thailand |
| User | May Thu (မေသူ) | `may@nearly.app` | `Nearly123!` | English (`en`) | Yangon, Myanmar |
| Admin | Operations Admin | `admin@nearly.app` | `Admin123!` | English (`en`) | Operations Console (`/admin`) |

---

## Implemented SRS Capabilities

- **Authentication & Sessions** (`/api/auth/*`): `scrypt` password hashing, HTTP-only session cookies, active session listing, device registration, account deletion.
- **Mutual-Consent Device Pairing** (`/api/connections/*`): Expiring, single-use SHA-256-hashed QR & 8-char invitation codes, approve/reject requests, granular permissions (`can_view_location`, `can_send_emergency`, `can_view_location_history`), Pause vs Disconnect (with immediate revocation + confirmation modal), and Block/Unblock.
- **Global Live Location Sharing** (`/api/location/*`, `/map`): Interactive Leaflet/CartoDB worldwide map, browser Geolocation API watch + demo movement simulator, accuracy circles, UTC & local timestamps, and strict SRS Section 9.7 status badges (`Live`, `Last Known (Stale > 3m)`, `Sharing Paused`, `Permission Denied`, `Unavailable`).
- **Emergency SOS & Alarm System** (`/api/emergency/*`, `/emergency`): Hold-for-1.5s SOS trigger (prevents accidental taps), duplicate-event guard, instant Server-Sent Events (`/api/realtime/stream`) delivery, full-screen high-contrast recipient alert overlay, Web Audio API repeating alarm siren, Browser Notification API + PWA Service Worker (`public/sw.js`), Acknowledge, Resolve, and Cancel Accidental SOS.
- **Bilingual Myanmar & English** (`src/lib/i18n.ts`): Persistent language switcher (`en`/`my`), Myanmar Unicode typography (`Noto Sans Myanmar`), and recipient-localized notifications.
- **Privacy-First Admin Dashboard** (`/admin`): Platform KPIs, user search & suspend/restore, SOS delivery telemetry, and security audit logs — strictly enforcing SRS Section 15.2 (administrators cannot view unrestricted live GPS coordinates).
- **Supabase Cloud Deployment**: Full PostgreSQL schema, helper functions, Realtime publication, and strict Row Level Security policies in [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql).
