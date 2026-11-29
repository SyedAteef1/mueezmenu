# Tasty Town Restaurant – QR menu with admin

A mobile-first digital food menu for Tasty Town Restaurant, with an admin panel. Print the QR code, customers scan it and see the menu.

- **Customers**: menu by category with sticky tabs, search, dish photos and details, prices in ₹,
  "sold out" labels, and (if filled in) call / WhatsApp / order links (Swiggy, Zomato, website) / branches
  with Google Maps directions.
- **Admin** (`/admin`, password protected, works on a phone): add and edit dishes (name, description,
  price, old price, photo upload, badge, calories, sold out, hide), categories (rename, reorder, hide, add,
  delete), restaurant info (name, logo, header photo, phone, WhatsApp, Instagram, order links, branches),
  currency format, an optional Arabic version, and download the **QR code** (PNG / SVG) or a print-ready
  **sticker**.
- Edits go live as soon as you press **Save & publish**. The QR code never changes.

The menu ships with the Tasty Town banner and 14 sample dishes in the banner's categories (momos, burgers,
fries, sandwiches, noodles, rolls, Chinese starters) in `data/menu.seed.json`, so it isn't empty on day one.
Prices are placeholders: edit or delete them from the admin.

## Deploy (Vercel)

1. Import this GitHub repo at vercel.com/new (framework: Next.js, no settings to change).
2. **Environment Variables** → add `ADMIN_PASSWORD` (the password you'll give the owner). Deploy.
3. Project → **Storage → Create → Blob** → connect it to the project (all environments). This adds
   `BLOB_READ_WRITE_TOKEN`; it's where menu edits and uploaded photos are saved.
4. **Deployments → ⋯ → Redeploy** so the Blob connection is picked up.
5. Open `https://<your-app>.vercel.app/admin`, log in, go to **QR code**, download the sticker.

Using a custom domain? Add it and set `NEXT_PUBLIC_SITE_URL` to it **before** printing the QR.

Without step 3 the menu still shows, but saving and photo uploads fail (the admin shows a warning).
Any other Node host also works: without a Blob token, data is stored on disk in `./.data`
(set `DATA_DIR` to a persistent volume).

## Run locally

```bash
npm install
npm run dev          # http://localhost:3000, admin password is "admin" unless ADMIN_PASSWORD is set
```

`npm run build && npm start` runs the production build (needs `ADMIN_PASSWORD` in `.env.local`).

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
- The menu is one JSON document (`lib/types.ts`). Every save writes a new version (`menu/v-<timestamp>.json`
  in Blob, last 30 kept). Saves are validated server-side (`lib/validate.ts`: only `https://` links, sane
  prices, etc.).
- The public page reads the menu from a server cache that is cleared on every save, so scans are fast and
  barely touch storage.
- If two people edit at once, the second save is stopped with a "changed from another device" prompt instead
  of silently overwriting.
