# Anna Hari Kirana — Udhaari Khata

Mobile-first udhaari (store credit) tracker for **Anna Hari Kirana (अण्णा हरी किराणा)**, Saikheda, Nashik. Built with React, Vite, Tailwind CSS v4, and Supabase, and deployed on Netlify Free.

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

> Use only the client-safe publishable key. Never place `service_role` or `sb_secret_` keys in frontend code or env files.

## One-Time Supabase Setup

1. Open **Supabase Dashboard → SQL Editor → New query**, paste [supabase/schema.sql](supabase/schema.sql), and click **Run**.
2. Go to **Authentication → Sign In / Providers** (Auth Settings) and **disable public sign-ups** (`Allow new users to sign up` → OFF).
3. Go to **Authentication → Users → Add user** and create the shop owner account:
   - **Email:** `91<10-digit-phone>@auth.annaharikirana.in` (e.g., `919876543210@auth.annaharikirana.in`)
   - **Password:** Strong password (8+ characters recommended)
   - **Auto Confirm User:** Enabled
4. **Free-tier notes:** Supabase Free projects pause after **7 days of inactivity** and do **not** include automatic daily backups. Download a weekly JSON or CSV backup from the `/backup` screen inside the app.

## Netlify Deployment (via GitHub)

1. Push this repository to a **private** GitHub repo (ensure `.env.local` is not committed).
2. In Netlify, open your **Team Projects** page → **Add new project** → **Import an existing project** → connect your private GitHub repository.
3. Configure build settings:
   - **Build command:** `npm run build`
   - **Publish directory:** `dist`
   - **Branch:** `main`
4. Open **Project configuration → Environment variables** and add:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
   - *(Optional)* `NODE_VERSION` = `22`
   - Do **not** mark public `VITE_` variables as secret. If Netlify's Secrets Controller smart detection flags them during a build, add `SECRETS_SCAN_OMIT_KEYS` set to `VITE_SUPABASE_URL,VITE_SUPABASE_PUBLISHABLE_KEY`.
5. Trigger a **fresh deploy** whenever you add or change environment variables so Vite bakes them into the bundle.
6. **SPA Routing:** `public/_redirects` (`/* /index.html 200`) is automatically copied into `dist/_redirects` during `npm run build`.

### Netlify Credit-Saving Workflow

- Netlify Free has a hard cap of **300 credits/month** (commercial use allowed).
- Production deploys cost **15 credits** each, while **Deploy Previews**, **branch deploys**, and **failed deploys** are free.
- Test changes locally (`npm run dev` / `npm run build`) or on a feature branch first, then merge batched changes into `main`.
- **Badge note:** Public projects on Netlify Free teams created on/after Oct 30, 2026 show a "Powered by Netlify" badge in the bottom-right corner. If you deploy publicly and notice overlap with the floating `+ Customer` button on mobile, increase its bottom offset in `src/pages/Dashboard.jsx`.

## Optional Custom Domain & Android Install

- **Custom Domain:** Add your domain in Netlify Domain Management using either **Netlify DNS**, a `CNAME` record for `www` (or alias), or an `A` record for the apex/root domain. Free HTTPS is provisioned automatically.
- **Android Home Screen:** Open the live app URL in Chrome on Android → tap the **⋮ menu** → **Add to Home screen** / **Install app**. The app uses `public/manifest.webmanifest` for standalone launch (no service worker caches live Supabase responses). *(Optional: add `192×192` and `512×512` PNG icons alongside `public/icon.svg` for best splash-screen fidelity.)*

## Pre-Launch Manual Test Checklist

From [docs/SRS.md](docs/SRS.md) Section 7:

- [ ] Logged-out visit to `/`, `/customer/any`, or `/backup` redirects to `/login`.
- [ ] Public sign-up is disabled in Supabase; login succeeds with owner phone + password and rejects wrong credentials with a generic error.
- [ ] Adding a customer normalizes `+91 98765 43210` to `9876543210`, rejects invalid numbers (e.g., 9 digits or starting with 5), and shows a non-blocking warning for duplicate active phone numbers.
- [ ] Adding Credit (`₹500`) and Payment (`₹200`) updates running balance (`₹500 → ₹300`), Dashboard totals, and matches `customer_balances`.
- [ ] Editing the `₹500` entry to `₹400` or deleting an entry recalculates all running balances accurately.
- [ ] Submitting an entry between `12:00 AM` and `5:29 AM IST` counts under the correct IST date.
- [ ] Opening a downloaded CSV in Microsoft Excel displays Marathi Devanagari names clearly without garbled characters.
- [ ] Tapping **Send WhatsApp** opens `wa.me/91<phone>` with properly rendered Marathi or English text and updated balance (tested on your own number).
- [ ] Refreshing `/backup` or `/customer/:id` on the live `*.netlify.app` URL loads properly (confirming `_redirects` works).
