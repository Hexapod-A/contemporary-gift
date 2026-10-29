# Contemporary Gift

The Contemporary Gift online shop, rebuilt in code (Next.js App Router + Tailwind CSS) from the old WordPress site's homepage layout.
The backend is Supabase (products, orders, customer accounts) with Paystack for payments.

The site runs without any keys. If the environment variables are missing, it uses the demo products in `data/products.ts`, and checkout shows a "call us to order" message instead of opening Paystack.

## Pages

| Page | Path |
| --- | --- |
| Home (same section order as the old site) | `app/page.tsx` + `components/home/*` |
| Shop (categories, price filter, sorting, search) | `app/shop` |
| Product | `app/product/[slug]` |
| Cart + Paystack checkout | `app/cart` |
| Account (Supabase login / signup, order history) | `app/account` |
| Wishlist | `app/wishlist` |
| Contact (details, form, map) | `app/contact` |
| About (story, delivery, FAQs) | `app/about` |
| Paystack verification (server) | `app/api/paystack/verify/route.ts` |

## Where to change things

- **Phone, email, address, social links, delivery fee:** `lib/site.ts`
- **Brand colours:** `tailwind.config.ts`
- **Demo products and categories:** `data/products.ts` (images in `public/images/products/`)
- **Logo:** `public/images/logo.png`
- **Hero slides:** `components/home/HeroSlider.tsx`

## Run it locally

```bash
npm install
cp .env.example .env.local   # fill in later, optional for now
npm run dev                  # http://localhost:3000
```

## 1. Set up Supabase

1. Create a project at https://supabase.com.
2. Open **SQL Editor**, paste and run `supabase/schema.sql`, then `supabase/seed.sql`.
   This creates `categories`, `products`, `orders` and `order_items`, turns on row level security, and loads the product catalogue (the items from the old homepage).
3. Go to **Project Settings > API** and copy into `.env.local`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (server only, never put it in client code)
4. **Authentication > Providers:** Email is on by default. Under **URL Configuration** set your site URL.

To add or edit products later, use the Supabase **Table Editor** on `products`. Images can be a path in `public/images/products/` or a full https URL (for example from Supabase Storage).

## 2. Set up Paystack

1. In the Paystack dashboard go to **Settings > API Keys & Webhooks**.
2. Copy the keys into `.env.local`:
   - `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY` (pk_test_... or pk_live_...)
   - `PAYSTACK_SECRET_KEY` (sk_test_... or sk_live_..., server only)
3. Start with test keys and Paystack's test cards, then switch to live keys.

How a payment works: the cart opens the Paystack popup with the total in kobo. When it succeeds, the browser calls
`/api/paystack/verify`. That route checks the payment with Paystack using the secret key, recalculates the total from the
product prices on the server, then saves the order and its items in Supabase.

## Vercel (live hosting)

This repo is linked to the Vercel project **contemporary-gift**. Every push to `main` redeploys automatically.
The site runs without keys (demo products, "call us to order" at checkout). To switch on the real backend, add these in
Vercel > Project > Settings > Environment Variables (Production), then redeploy:

- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (Supabase, see step 1)
- `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY`, `PAYSTACK_SECRET_KEY` (Paystack, see step 2)
- `NEXT_PUBLIC_SITE_URL` (the live address, e.g. your custom domain)

## 3. Deploy

The checkout needs the API route, so deploy as a normal Next.js app (Vercel, Netlify, Render, Railway or any Node host):

```bash
npm run build
npm start
```

Add the same environment variables in your host's dashboard.

### Static copy (no payments)

`npm run build:static` creates a plain static site in `out/` using the demo products (the API route is left out).
It can go on any static host, but checkout and accounts only work in the full deployment above.

## Tests

```bash
npm test
```

Checks the pages, viewport tags, product data, images and that no placeholder text is left in the build.

## Photo credits

Product and banner photos are from Pexels (free for commercial use, https://www.pexels.com/license/). The photo IDs are listed in `public/images/CREDITS.md`.
