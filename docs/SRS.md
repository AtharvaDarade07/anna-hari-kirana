# Software Requirements Specification (SRS) — Anna Hari Kirana Udhaari Tracker

## Document Control

- **Project Name:** Anna Hari Kirana — Udhaari Khata (`anna-hari-kirana`)
- **Store & Location:** Anna Hari Kirana (अण्णा हरी किराणा), Saikheda, Nashik, Maharashtra
- **Prepared For:** Atharva Darade
- **Version:** 1.0 (MVP)
- **Date:** December 31, 2026
- **Status:** Approved for Development

## 1. Introduction

### 1.1 Purpose

This document defines the functional, data, security, UI, and deployment requirements for a mobile-first web application that tracks customer udhaari (store credit) and repayments for Anna Hari Kirana, replacing or backing up the manual paper notebook with fast entry, live balance calculation, and one-tap WhatsApp notifications.

### 1.2 Scope

**In Scope (Version 1.0):**

- Single-owner login using a 10-digit Indian mobile number and password (no SMS OTP gateway).
- Customer directory with mandatory 10-digit Indian mobile numbers, area/nickname notes, duplicate-number warnings, search, and archive/restore support.
- Fast recording, editing, and deletion of Credit Given (+ ₹) and Payment Received (- ₹) entries.
- Live server-side customer balance calculation and chronological running-balance ledger.
- One-tap Call (`tel:+91...`) and WhatsApp redirect (`wa.me/91...`) notifications in Marathi (`mr`) or English (`en`) after transactions and as balance reminders.
- Today's IST metrics, date-range summary reports, and one-click CSV (Excel-safe UTF-8) + full JSON backups.
- Installable mobile home-screen shortcut via Web App Manifest.

**Out of Scope (Version 1.0):**

- Inventory, billing/POS invoices, GST calculation, or supplier accounts.
- Automated background WhatsApp sending (requires paid WhatsApp Business Cloud API + Meta verification).
- SMS OTP authentication (requires paid SMS provider + India TRAI DLT registration).
- Multi-staff role permissions or customer self-login portals.
- Offline write queues (online connection is required to record transactions accurately).

### 1.3 User Role

- **Shop Owner (Single Authenticated Role):** Full read/write access to their own customers, transactions, reports, and backups. Unauthenticated visitors can only view the login screen.

## 2. System Architecture & Tech Stack

| Layer | Technology | Rationale & Key Free-Tier Notes |
| --- | --- | --- |
| Frontend | React + Vite + Tailwind CSS v4 (`@tailwindcss/vite`) | Fast mobile load times; CSS-first Tailwind config (`@import "tailwindcss";`, no `tailwind.config.js`). |
| Routing & Icons | `react-router-dom`, `lucide-react` | Client-side routing across 4 views with clean, legible mobile icons. |
| Backend & Database | Supabase (PostgreSQL + Auth + RLS) | Relational ledger with SQL view balances. Free tier allows commercial use (500 MB DB, 50,000 MAU); projects pause after 7 days of inactivity and do not include automated daily backups. |
| API Client | `@supabase/supabase-js` | Connects using the publishable key (`VITE_SUPABASE_PUBLISHABLE_KEY` / `sb_publishable_...`). Secret keys remain strictly out of browser code. |
| Hosting | Netlify Free (via GitHub) | \$0 Free tier with commercial use allowed and a 300 credits/month hard cap. Deploy Previews, branch deploys, and failed deploys are free (production deploys consume 15 credits each). Public projects on Free teams created on/after Oct 30, 2026 display a "Powered by Netlify" badge in the bottom-right corner. Requires `public/_redirects` for SPA routes. |
| Notifications & Calling | Native `https://wa.me/` & `tel:` links | Zero messaging fees; opens the pre-filled WhatsApp chat or phone dialer directly on Android/desktop. |

## 3. Functional Requirements

| ID | Feature | Requirement Specification | Priority |
| --- | --- | --- | --- |
| FR-01 | Phone-Number Login | Login form accepts only a 10-digit Indian mobile number (`^[6-9]\d{9}$`) and password (minimum 6 chars; 8+ recommended). Internally maps the phone number to `91<10-digits>@auth.annaharikirana.in` and calls `supabase.auth.signInWithPassword()`. No public sign-up UI or route exists. Public sign-ups must also be disabled in the Supabase dashboard. | High |
| FR-02 | Customer Management | Create and edit customers with: Name (required), Phone (required, normalized to 10 digits matching `^[6-9]\d{9}$`), and Note/Area (optional, e.g., "Near temple"). Allow shared phone numbers (e.g., family members) with a non-blocking warning if another active customer uses the same number. Archive/restore customers via `is_archived` instead of hard-deleting records with transaction history. | High |
| FR-03 | Add Credit / Payment | Quick modal triggered from a customer ledger (or quick actions) supporting two modes: Given (credit, + ₹) and Received (payment, - ₹). Requires `amount > 0` (up to 2 decimal places). Payments include optional `payment_mode` (`cash`, `upi`, `other`; default `cash`). Optional note (items bought or remark) and `occurred_at` date/time defaulting to current time. | High |
| FR-04 | Ledger & Running Balance | Displays a customer's total pending balance header and chronological history. Running balance is computed ascending by `(occurred_at, created_at, id)` and rendered newest-first. Owner can edit an entry or delete it via an explicit confirmation modal; balances update from the `customer_balances` PostgreSQL view after every write. | High |
| FR-05 | Dashboard & Metrics | Displays three summary cards: Total Pending Udhaari (sum of positive balances across active customers), Given Today (IST), and Received Today (IST). Instant client-side search filters by name, phone number, or note. Default sort places highest pending balance first, with options for Recent Activity and Name (A–Z). Includes a toggle to view Archived customers. | High |
| FR-06 | WhatsApp & Call Actions | Every customer row and ledger header provides a Call (`tel:+91<phone>`) and WhatsApp Reminder link. Immediately after saving a credit or payment entry, the confirmation screen displays a tappable `<a href="https://wa.me/91<phone>?text=..." target="_blank" rel="noopener noreferrer">` button (avoiding async `window.open` popup blocks) pre-filled with transaction amount, item/mode, and updated total balance. | High |
| FR-07 | Reports & Backups | `/backup` screen shows Today's transactions feed (IST), custom date-range totals (Credit Given, Payments Received, Net Change), and one-click downloads for: Customers CSV, Transactions CSV, Single-Customer Statement CSV (from Ledger), and Full JSON Backup (customers + transactions). CSV exports include a UTF-8 BOM (`\uFEFF`) so Marathi Devanagari text opens properly in Excel, and neutralize leading `=`, `+`, `-`, `@` characters in text cells. | High |
| FR-08 | Language Toggle & PWA | Toggle between Marathi (`mr`, default) and English (`en`) for WhatsApp notification templates, persisted in `localStorage`. Core buttons keep crisp English/bilingual cues (e.g., Given (+ ₹) / Received (- ₹)). Includes `public/manifest.webmanifest` for Android "Add to Home Screen" without caching live Supabase API responses in a service worker. | Medium |

## 4. Database Schema & Security Specification

Canonical SQL lives at `supabase/schema.sql` and matches the finalized PostgreSQL design:

- `public.customers`: `id` (uuid PK), `owner_id` (uuid FK → `auth.users`, default `auth.uid()`), `name` (text, not null), `phone` (text, not null, `check (phone ~ '^[6-9][0-9]{9}$')`), `note` (text), `is_archived` (boolean, default `false`), `created_at` (timestamptz).
- `public.transactions`: `id` (uuid PK), `owner_id` (uuid FK → `auth.users`, default `auth.uid()`), `customer_id` (uuid FK → `customers.id on delete restrict`), `type` (`'credit' | 'payment'`), `amount` (`numeric(10,2) check (amount > 0)`), `payment_mode` (`'cash' | 'upi' | 'other' | null`), `note` (text), `occurred_at` (timestamptz), `created_at` (timestamptz).
- **Indexes:** `(owner_id)` on both tables, `(owner_id, phone)` (non-unique) on `customers`, and `(customer_id, occurred_at desc)` on `transactions`.
- **View — `public.customer_balances`:** Created `with (security_invoker = true)`. Aggregates `credit - payment` into `current_balance` (`numeric(10,2)`) and returns `last_transaction_at`. Avoids balance drift when entries are edited or deleted.

**Security & RLS:**

- Revoke all privileges on both tables and the view from `anon` and `authenticated`, then grant explicit table CRUD and view `SELECT` only to `authenticated`.
- RLS enabled on both tables using cached `(select auth.uid()) = owner_id`.
- `transactions` write check additionally confirms the referenced `customer_id` belongs to `(select auth.uid())`.
- Frontend build includes only `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. `.env.local` is excluded from Git.

## 5. Non-Functional Requirements

- **Mobile-First Ergonomics:** Optimized for 360px–430px phone viewports with touch targets of at least ~44px height, high-contrast color coding (orange/red for credit given, emerald green for payment received), and `inputMode="numeric"` / `inputMode="decimal"` keypads on phone and amount fields.
- **Timezone Consistency:** All "Today" summaries and date-range filters use IST (`Asia/Kolkata`, `UTC+05:30`) boundaries (`YYYY-MM-DDT00:00:00+05:30` to `YYYY-MM-DDT23:59:59.999+05:30`) so entries logged between 12:00 AM and 5:29 AM IST count on the correct local day.
- **Data Integrity & Backups:** Monetary totals sum `Number` values carefully rounded to 2 decimals / integer paise (₹ formatted via `Intl.NumberFormat('en-IN')`). Weekly manual JSON/CSV backup download recommended since Supabase Free lacks automated daily backups.
- **Performance:** Initial customer list loads in one query against `customer_balances`; typical shop scale (dozens to low thousands of entries) renders fast without heavy charting or state libraries.
- **Localization & Encoding:** Full UTF-8 Devanagari support across React UI, WhatsApp URL encoding (`encodeURIComponent`), and Excel CSV downloads.
- **Security Hygiene:** No `service_role` or `sb_secret_` keys in client code, no unauthenticated API routes, and generic login error wording ("Invalid phone number or password.") to avoid confirming registered phone numbers.

## 6. Screen Map & Edge Cases

**Screens:**

- `/login`: Owner Phone (`+91` prefix) + Password + Sign In button.
- `/` (Dashboard): Header (store title, MR/EN toggle, Backup icon, Sign Out), 3 stat cards, search & sort bar, customer cards (name, phone, area note, live balance, Call & WhatsApp buttons), Archived filter, floating `+ Customer` button.
- `/customer/:id` (Khata Ledger): Back arrow, customer details + Edit/Archive actions, Call & WhatsApp Reminder buttons, large Given (+ ₹) & Received (- ₹) buttons, Export Statement CSV button, chronological running-balance transaction list with Edit/Delete actions.
- `/backup` (Reports & Backup): Today's IST feed, custom From/To date range summary, CSV & JSON backup download buttons, and Sign Out.

**Key Edge Cases:**

| Scenario | Expected Behavior |
| --- | --- |
| Customer pays more than owed (advance) | `current_balance` goes negative; WhatsApp message states "Advance balance / जमा शिल्लक" instead of pending udhaari; Dashboard "Total Pending" sums only positive balances (and notes advance separately). |
| Two customers share one phone number | Allowed by non-unique DB index; modal shows a gentle yellow notice naming the existing customer and lets owner continue. |
| Owner deletes or edits an older entry | Confirm dialog shown on delete; DB updates row; Ledger recalculates all running balances and re-fetches exact balance from `customer_balances`. |
| Entry submitted at 12:30 AM IST | Counted under today's IST date, not yesterday's UTC date. |
| Customer archived with pending balance | Hidden from default active dashboard list, remains visible under Archived tab so no record is lost; can be restored in one tap. |
| Pasted phone number with `+91`, spaces, or leading `0` | Normalized cleanly to 10 digits before validation, login mapping, DB insert, or `wa.me` generation. |

## 7. Pre-Launch Acceptance Checklist

- [ ] Logged-out visit to `/`, `/customer/any`, or `/backup` redirects to `/login`.
- [ ] Public sign-up is disabled in Supabase; login succeeds with owner phone + password and rejects wrong credentials.
- [ ] Adding a customer normalizes `+91 98765 43210` to `9876543210` and rejects invalid numbers (e.g., 9 digits or starting with 5).
- [ ] Adding Credit (₹500) and Payment (₹200) updates running balance (₹500 → ₹300), Dashboard totals, and matches `customer_balances`.
- [ ] Editing the ₹500 entry to ₹400 or deleting an entry recalculates all running balances accurately.
- [ ] Tapping Send WhatsApp opens `wa.me/91<phone>` with properly rendered Marathi or English text and updated balance (tested on own number).
- [ ] Opening downloaded CSV in Excel displays Marathi names clearly without garbled characters.
- [ ] Refreshing `/backup` or `/customer/:id` on the deployed Netlify (`*.netlify.app`) URL loads properly (SPA `_redirects` working).
