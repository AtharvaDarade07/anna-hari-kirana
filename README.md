# Anna Hari Kirana — Udhaari Khata (v2.0)

Modern, animated, mobile-first digital udhaari (store credit) platform for **Anna Hari Kirana (अण्णा हरी किराणा)**, Saikheda, Tal. Niphad, Dist. Nashik, Maharashtra.

Built with React, Vite, Tailwind CSS v4, `motion`, `react-to-print`, and Supabase — deployed on Netlify Free.

## Version 2.0 Highlights

- **Cohesive Animated UI:** Deep emerald (`#064e3b`), saffron-gold (`#f59e0b`), and cream (`#fbfaf6`) glass design system with `Plus Jakarta Sans`, `Tiro Devanagari Marathi`, and `Noto Sans Devanagari`.
- **Public Store & Story Pages:**
  - `/` — Animated landing page with sample khata preview stack and quick links.
  - `/about` — **"अण्णा हरींची यशोगाथा"** featuring owners **Mr. Sudhakar Anna Aghav**, **Mr. Ravindra Sudhakar Aghav**, and **Mr. Dhananjay Sudhakar Aghav**.
- **Read-Only Customer Portal (RPC-backed):**
  - `/check` — Lookup by 10-digit mobile number + 6-digit khata code (`lookup_customer_portal`).
  - `/c/:token` — Shareable personal khata link (`get_customer_portal_by_token`).
- **Owner Management Suite (`/owner/*`):**
  - `/login` — Owner phone + password sign-in (no public sign-up).
  - `/owner` — Summary cards, search/sort, Active/Archived tabs, Call & WhatsApp reminders, raised `+ Customer` FAB (`bottom-20 right-4`).
  - `/owner/customer/:id` — Full ledger with integer-paise running balance, Portal Share Panel (copy code/link, reset link & code), and PDF/CSV statement export.
  - `/owner/reports` — Today's IST feed, custom IST date-range summary, and full PDF/CSV exports.
- **PDF & CSV Exports Only:** A4 Save-as-PDF via `react-to-print` (real browser Marathi Devanagari font shaping) and Excel-safe UTF-8 CSV exports (with `\uFEFF` BOM and formula-injection neutralization).

## Local Development

```bash
npm install
npm run dev      # Start local dev server
npm run build    # Build production bundle into dist/
npm run lint     # Run oxlint checks
```

Copy `.env.example` to `.env.local` and fill in your Supabase project values (never commit `.env.local`):

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your_key_here
```

> Use the base project URL ending right at `.supabase.co` (no `/rest/v1`). Use only the client-safe publishable key — never place `service_role` or `sb_secret_` keys in frontend code.

## One-Time Supabase Setup

1. Open **Supabase Dashboard → SQL Editor → New query**, paste [supabase/schema.sql](supabase/schema.sql), and click **Run**.
2. Run `supabase/migration_v2_customer_portal.sql` once in the **SQL Editor** to enable `share_token`, `access_code`, `lookup_customer_portal`, and `get_customer_portal_by_token` for the `/check` and `/c/:token` customer portal.
3. Go to **Authentication → Sign In / Providers** and **disable public sign-ups** (`Allow new users to sign up` → OFF).
4. Go to **Authentication → Users → Add user** and create the shop owner account:
   - **Email:** `91<10-digit-phone>@auth.annaharikirana.in`
   - **Password:** Strong password (8+ characters recommended)
   - **Auto Confirm User:** Enabled
5. **Free-tier notes:** Supabase Free projects pause after **7 days of inactivity** and do **not** include automatic daily backups. Export a weekly **PDF** or **CSV** copy from `/owner/reports`.

## Netlify Deployment & Credit-Saving Workflow

1. Push to a **private** GitHub repo (confirm `.env.local` is never tracked or staged).
2. In Netlify: **Add new project → Import an existing project** → connect GitHub repo:
   - **Build command:** `npm run build`
   - **Publish directory:** `dist`
   - **Branch:** `main`
3. Under **Project configuration → Environment variables**, add:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
   - *(Optional)* `NODE_VERSION` = `22`
   - Do **not** mark public `VITE_` keys as secret. If Secrets Controller flags them, add `SECRETS_SCAN_OMIT_KEYS` = `VITE_SUPABASE_URL,VITE_SUPABASE_PUBLISHABLE_KEY`.
4. To let phones reach `/login`, `/check`, and `/c/:token` without a Netlify team login prompt, set **Project configuration → General → Visitor access → Project visibility** to **Public**.
5. **SPA Routing:** `public/_redirects` (`/* /index.html 200`) is automatically copied into `dist/_redirects` during `npm run build`.
6. **Save Netlify Credits:** Netlify Free has a **300 credits/month** hard cap. Production deploys to `main` cost **15 credits** each, whereas **branch deploys**, **Deploy Previews**, and **failed deploys** are free. Test updates locally or on a **Netlify branch Deploy Preview** before merging batched changes into `main`.

## Pre-Launch Manual Check Checklist

- [ ] Run `supabase/migration_v2_customer_portal.sql` once in Supabase SQL Editor.
- [ ] Logged-out visit to `/owner`, `/owner/customer/any`, or `/owner/reports` redirects to `/login`.
- [ ] Public sign-up is disabled; owner login succeeds and rejects wrong credentials generically.
- [ ] Customer lookup on `/check` rejects bad phone/code pairs and loads valid read-only statements via RPC.
- [ ] Shareable `/c/:token` link shows masked phone, live balance, PDF/CSV exports, and invalid-link fallback.
- [ ] Resetting Link & Code on `/owner/customer/:id` immediately invalidates the old link and code.
- [ ] Adding/editing/deleting transactions recalculates integer-paise running balances accurately.
- [ ] Opening downloaded CSV in Microsoft Excel displays Marathi names cleanly without garbled text.
- [ ] A4 PDF print preview renders Marathi Devanagari cleanly using browser fonts.
- [ ] Refreshing `/about`, `/check`, `/owner/reports`, or `/owner/customer/:id` on `*.netlify.app` loads cleanly.
- [ ] Verify the raised `+ Customer` button clears the bottom-right "Powered by Netlify" badge on a ~360px phone.
- [ ] Install on Android Chrome via **⋮ menu → Add to Home screen / Install app**.
