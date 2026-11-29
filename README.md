# Kabab Shams – QR menu

A mobile-first digital menu for **Kabab Shams (كباب شمس)** with an admin panel.

- **Customers** scan the QR code and see the menu: 17 categories, 114 dishes with photos, prices in KD,
  English / Arabic (RTL) switch, search, dish details, order links (website, Talabat, Deliveroo, Keeta,
  Snoonu, Jahez), branches with Google Maps directions, call / WhatsApp / Instagram.
- **Admin** (`/admin`, password protected) can edit everything live from a phone or laptop: dishes (name,
  description EN/AR, price, old price, photo upload, badge, calories, sold out, hide), categories (rename,
  reorder, hide, add, delete), restaurant info (logo, header photo, phone, WhatsApp, order links, branches),
  and download the **QR code** (PNG / SVG) or a ready-to-print **sticker**.
- Edits go live as soon as you press **Save & publish**. The QR code never changes.

The initial menu (text + photos) was imported from the restaurant's current online menu on 29 Nov 2026
(`data/menu.seed.json`, photos in `public/menu/`).

## Deploy (Vercel, ~5 minutes)

1. Push this folder to a GitHub repo and import it in Vercel (framework: Next.js, no settings to change).
2. In the Vercel project: **Settings → Environment Variables** → add `ADMIN_PASSWORD` (pick a strong one).
3. **Storage → Create → Blob** → connect it to the project. This adds `BLOB_READ_WRITE_TOKEN` automatically;
   it's where menu edits and uploaded photos are saved.
4. Redeploy. Open `https://<your-app>.vercel.app/admin`, log in, go to **QR code**, download the sticker.
5. Optional: add a custom domain (e.g. `menu.kababshams.com`) and set `NEXT_PUBLIC_SITE_URL` to it **before**
   printing the QR, so the printed code points at the domain you'll keep.

Without step 3 the menu still shows, but saving and photo uploads fail (the admin shows a warning).

Any other Node host (VPS, Railway, Render with a disk) also works: without a Blob token, data is stored on
disk in `./.data` (set `DATA_DIR` to a persistent volume).

## Run locally

```bash
npm install
npm run dev          # http://localhost:3000, admin password is "admin" unless ADMIN_PASSWORD is set
```

`npm run build && npm start` runs the production build (requires `ADMIN_PASSWORD` in `.env.local`).

## Environment variables

| Name | Required | What it does |
| --- | --- | --- |
| `ADMIN_PASSWORD` | yes (production) | Password for `/admin`. |
| `BLOB_READ_WRITE_TOKEN` | on Vercel | Set automatically when a Blob store is connected. |
| `SESSION_SECRET` | no | Signs the login cookie (defaults to the password; changing the password logs everyone out). |
| `NEXT_PUBLIC_SITE_URL` | no | URL encoded in the QR code. Defaults to the address the admin is opened from. |
| `DATA_DIR` | no | Where to store data without Blob (default `./.data`). |

## How it works

- Next.js 16 (App Router). Public page `app/page.tsx` + `app/MenuView.tsx`; admin in `app/admin/`.
- Menu data is one JSON document (`lib/types.ts`). Every save writes a new version
  (`menu/v-<timestamp>.json` in Blob; the last 30 are kept, so a bad edit can be rolled back by re-saving an
  older file). Saves are validated server-side (`lib/validate.ts`: only `https://` links, sane prices, etc.).
- The public page reads the menu from a server cache that is cleared on every save, so scans are fast and
  barely touch storage.
- If two people edit at once, the second save is stopped with a "changed from another device" prompt instead
  of silently overwriting.
- Language: Arabic phones get Arabic automatically; the choice is remembered.
