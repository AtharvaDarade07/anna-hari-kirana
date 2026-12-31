# Software Requirements Specification (SRS) — Anna Hari Kirana Udhaari Tracker

## Document Control

- **Project Name:** Anna Hari Kirana — Udhaari Khata (`anna-hari-kirana`)
- **Store & Location:** Anna Hari Kirana (अण्णा हरी किराणा), Saikheda, Tal. Niphad, Dist. Nashik, Maharashtra
- **Owners:** Mr. Sudhakar Anna Aghav, Mr. Ravindra Sudhakar Aghav, Mr. Dhananjay Sudhakar Aghav
- **Version:** 2.0
- **Date:** December 31, 2026
- **Status:** Production Ready

## 1. Introduction

### 1.1 Purpose

This document defines the functional, data, security, UI, and deployment requirements for **Anna Hari Kirana — Udhaari Khata**, a modern, animated, mobile-first web application combining a public storefront & story site, a read-only customer udhaari portal, and an authenticated owner khata dashboard with PDF and CSV exports.

### 1.2 Scope

**In Scope (Version 2.0):**

- Animated public landing page (`/`) and store story/heritage page (`/about` — `"अण्णा हरींची यशोगाथा"`) highlighting:
  - **Mr. Sudhakar Anna Aghav** (Founder & Proprietor)
  - **Mr. Ravindra Sudhakar Aghav** (Owner & Operations)
  - **Mr. Dhananjay Sudhakar Aghav** (Owner & Digital Khata)
- Private read-only customer udhaari portal accessible via:
  - Mobile number + 6-digit khata code lookup (`/check` → `lookup_customer_portal` RPC)
  - Unique shareable link (`/c/:token` → `get_customer_portal_by_token` RPC)
- Single-owner login (`/login`) using a 10-digit Indian mobile number and password (no SMS OTP gateway).
- Owner dashboard (`/owner`), customer ledger (`/owner/customer/:id`), and reports/exports (`/owner/reports`).
- Customer Portal Share Panel on `/owner/customer/:id` to copy 6-digit `access_code`, copy `/c/:share_token` link, and reset link/code behind a confirmation dialog.
- Fast recording, editing, and deletion of Credit Given (+ ₹) and Payment Received (- ₹) entries with integer-paise arithmetic.
- Live server-side customer balance calculation and chronological running-balance ledger.
- One-tap Call (`tel:+91...`) and WhatsApp redirect (`wa.me/91...`) notifications in Marathi (`mr`) or English (`en`) including optional portal link and 6-digit code.
- **Two export formats only:** A4 **PDF** (via `react-to-print` with full browser Marathi Devanagari shaping) and Excel-safe UTF-8 **CSV** (with `\uFEFF` BOM and formula-injection neutralization).
- Installable mobile home-screen shortcut via Web App Manifest.

**Out of Scope (Version 2.0):**

- Inventory, billing/POS invoices, GST calculation, or supplier accounts.
- Automated background WhatsApp sending (requires paid WhatsApp Business Cloud API + Meta verification).
- SMS OTP authentication (requires paid SMS provider + India TRAI DLT registration).
- Customer self-editing, customer password accounts, or offline write queues.
- JSON backup exports (standardized on PDF + CSV only).

### 1.3 User Roles

- **Public Visitor / Customer:** Can browse `/` and `/about`, and view strictly their own read-only statement via `/check` (matching phone + 6-digit code) or `/c/:token` (valid share token) powered exclusively by `SECURITY DEFINER` Supabase RPCs.
- **Shop Owner (Single Authenticated Role):** Full read/write access to customers, transactions, portal credentials, reports, and PDF/CSV exports under `/owner/*`.

## 2. System Architecture & Tech Stack

| Layer | Technology | Rationale & Key Free-Tier Notes |
| --- | --- | --- |
| Frontend | React + Vite + Tailwind CSS v4 (`@tailwindcss/vite`) | Fast mobile load times; CSS-first Tailwind `@theme` tokens (`#064e3b` emerald, `#f59e0b` saffron, `#fbfaf6` cream, `Plus Jakarta Sans`, `Tiro Devanagari Marathi`, `Noto Sans Devanagari`). |
| Animation & Print | `motion` (`motion/react`), `react-to-print` | Spring/scroll animations honoring `prefers-reduced-motion`, plus real browser font shaping for Marathi A4 Save-as-PDF statements. |
| Routing & Icons | `react-router-dom`, `lucide-react` | Client-side routing across public and `/owner/*` views with clean mobile icons. |
| Backend & Database | Supabase (PostgreSQL + Auth + RLS + RPCs) | Relational ledger with `customer_balances` view and customer portal RPCs (`lookup_customer_portal`, `get_customer_portal_by_token`). Free tier allows commercial use (500 MB DB, 50,000 MAU); projects pause after 7 days of inactivity and lack automated daily backups. |
| API Client | `@supabase/supabase-js` | Connects using the publishable key (`VITE_SUPABASE_PUBLISHABLE_KEY` / `sb_publishable_...`). Secret keys remain strictly out of browser code. |
| Hosting | Netlify Free (via GitHub) | \$0 Free tier with commercial use allowed and a 300 credits/month hard cap. Deploy Previews, branch deploys, and failed deploys are free (production deploys cost 15 credits each). Public projects on Free teams created on/after Oct 30, 2026 display a "Powered by Netlify" badge in the bottom-right corner. Requires `public/_redirects` for SPA routes. |
| Notifications & Calling | Native `https://wa.me/` & `tel:` links | Zero messaging fees; opens the pre-filled WhatsApp chat or phone dialer directly on Android/desktop. |

## 3. Functional Requirements

| ID | Feature | Requirement Specification | Priority |
| --- | --- | --- | --- |
| FR-01 | Phone-Number Login | `/login` accepts a 10-digit Indian mobile number (`^[6-9]\d{9}$`) and password (min 6 chars; 8+ recommended). Maps to `91<10-digits>@auth.annaharikirana.in` and calls `supabase.auth.signInWithPassword()`. No public sign-up UI or route exists. | High |
| FR-02 | Customer Management | Create/edit customers with Name (required), Phone (required, normalized to 10 digits matching `^[6-9]\d{9}$`), and optional Note/Area. Shared family phone numbers allowed with a non-blocking amber warning. Soft archive/restore via `is_archived`. | High |
| FR-03 | Add Credit / Payment | Animated modal supporting Given (credit, + ₹) and Received (payment, - ₹), amount > 0 (up to 2 decimals), optional `payment_mode` (`cash`/`upi`/`other`) on payments, optional note, and IST `occurred_at`. | High |
| FR-04 | Ledger & Running Balance | `/owner/customer/:id` fetches ascending by `(occurred_at, created_at, id)`, computes running balance in integer paise (`Math.round(amount * 100)`), and renders newest-first. Edit/delete refreshes both ledger and `customer_balances`. | High |
| FR-05 | Dashboard & Metrics | `/owner` displays Total Pending (active positive balances only, with separate advance chip), Given Today (IST), and Received Today (IST). Includes instant search, sliding `Active / Archived` tabs, sort selector, and raised `+ Customer` FAB (`bottom-20 right-4`). | High |
| FR-06 | WhatsApp & Call Actions | Direct `tel:+91...` and `wa.me/91...` links (`<a target="_blank" rel="noopener noreferrer">`, never `window.open()`). When `share_token` / `access_code` exist, messages include the customer's `/c/:token` URL and 6-digit code. | High |
| FR-07 | Reports & Exports (PDF & CSV Only) | `/owner/reports` provides Today's IST feed, custom IST date-range totals with Range PDF/CSV, paginated Full Report PDF, Customers CSV, and All Transactions CSV. CSV exports prepend UTF-8 BOM (`\uFEFF`) and neutralize formula prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`) on text cells. | High |
| FR-08 | Customer Portal (`/check` & `/c/:token`) | Public read-only access strictly through `supabase.rpc('lookup_customer_portal', ...)` and `supabase.rpc('get_customer_portal_by_token', ...)`. Zero direct queries to `public.customers` or `public.transactions` from public pages. Includes masked phone, animated balance, ledger history, and PDF/CSV exports. | High |
| FR-09 | Language Toggle & PWA | Marathi (`mr`, default) / English (`en`) WhatsApp template toggle persisted in `localStorage`. Standalone `public/manifest.webmanifest` with no service worker caching Supabase calls. | Medium |
| FR-10 | Public Brand & Story Pages | `/` (`Home`) and `/about` (`About`) showcase store identity, `"अण्णा हरींची यशोगाथा"`, and all three owners from `src/data/storeInfo.js` with zero fabricated contact info or fake stats. | Medium |

## 4. Database Schema & Security Specification

- Canonical base SQL: `supabase/schema.sql` (`public.customers`, `public.transactions`, indexes, `public.customer_balances` view with `security_invoker = true`, least-privilege grants, and cached `(select auth.uid()) = owner_id` RLS policies).
- Version 2.0 migration: Run `supabase/migration_v2_customer_portal.sql` once in the Supabase SQL Editor to add customer portal columns (`share_token`, `access_code`) and RPCs (`lookup_customer_portal`, `get_customer_portal_by_token`).
- Frontend build includes only `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. `.env.local` is excluded from Git.

## 5. Non-Functional Requirements

- **Mobile-First Ergonomics:** Optimized for 360px–430px phone viewports, ~44px touch targets, raised `+ Customer` FAB (`bottom-20 right-4`) clearing hosting badges, and `inputMode="numeric"` / `"decimal"` keypads.
- **Timezone Consistency:** All "Today" summaries and date-range filters use IST (`Asia/Kolkata`, `UTC+05:30`).
- **Print & Localization:** Real browser font shaping with `Plus Jakarta Sans`, `Tiro Devanagari Marathi`, and `Noto Sans Devanagari` for Marathi PDF print fidelity; UTF-8 BOM (`\uFEFF`) for Excel CSV compatibility.
- **Security Hygiene:** No `service_role` or `sb_secret_` keys in client code, no public sign-up routes, generic auth/lookup error messages, and read-only RPC boundary for customers.

## 6. Screen Map

- `/` — Animated Public Home Page (`Home`)
- `/about` — Store Heritage & Owners Page (`About` — `"अण्णा हरींची यशोगाथा"`)
- `/check` — Public Customer Lookup (`CustomerLookup`)
- `/c/:token` — Direct Shareable Customer Portal (`CustomerPortal`)
- `/login` — Owner Phone + Password Login (`Login` → redirects to `/owner`)
- `/owner` — Owner Dashboard (`Dashboard`, protected)
- `/owner/customer/:id` — Owner Customer Ledger & Portal Share Panel (`CustomerLedger`, protected)
- `/owner/reports` — Today's IST Feed, Date Range Summary & PDF/CSV Exports (`BackupReports`, protected)

## 7. Pre-Launch Acceptance Checklist

- [ ] Logged-out visit to `/owner`, `/owner/customer/any`, or `/owner/reports` redirects to `/login`.
- [ ] Public sign-up is disabled in Supabase; owner login succeeds and wrong credentials show a generic error.
- [ ] Customer lookup on `/check` rejects invalid phone/code pairs generically and loads matching read-only statement via RPC.
- [ ] Shareable `/c/:token` link renders masked phone, exact running balance, PDF/CSV downloads, and invalid-link fallback.
- [ ] Adding/editing/deleting transactions updates integer-paise running balances, Dashboard totals, and `customer_balances`.
- [ ] Resetting Link & Code on `/owner/customer/:id` invalidates the previous `/c/:token` link and 6-digit code.
- [ ] Marathi Devanagari renders cleanly in both A4 PDF print preview and downloaded CSV opened in Microsoft Excel.
- [ ] WhatsApp redirects open `wa.me/91<phone>` with Marathi/English text, updated balance, `/c/:token` link, and 6-digit code (tested on own number).
- [ ] Refreshing `/about`, `/check`, `/owner/reports`, or `/owner/customer/:id` on the deployed `*.netlify.app` URL loads cleanly (`_redirects` working).
- [ ] Floating `+ Customer` button clears the bottom-right "Powered by Netlify" badge on mobile (~360px).
