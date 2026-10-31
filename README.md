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
| Admin panel (owner/staff only) | `app/admin/*`, `app/api/admin/*`, `components/admin/*`, `lib/admin/*` |

## Where to change things

- **Phone, WhatsApp, email, address, hours, social links, delivery fee, homepage banner texts, FAQs:** the admin panel at `/admin`
  (Content & FAQs, Settings). `lib/site.ts` and `data/faq.ts` are the defaults used until something is saved there.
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

## 4. Automations

Four things run on their own once their keys are set. Each one is optional: if its keys are missing it is skipped
(with a line in the server log) and checkout keeps working.

| Automation | What happens | Code |
| --- | --- | --- |
| Order confirmation | After Paystack confirms a payment, the customer gets an email (order number, items, total in ₦) and an SMS. The owner gets a "new order" email. | `app/api/paystack/verify/route.ts`, `lib/notify/*` |
| Low-stock alerts | Paid quantities come off `products.stock`. When a product drops to its `low_stock_threshold` (default 5) or runs out, the owner gets an email (and an SMS if `STORE_ALERT_PHONE` is set). Product cards show "Only X left", sold-out items show "Out of stock" and can't be added to the cart. | `lib/stock.ts`, `supabase/migrations/20261029_automations.sql` |
| Abandoned-cart follow-up | Carts of signed-in customers, and of visitors who typed their email at checkout, are saved in the `carts` table. A scheduled job (daily at 10 AM Lagos time on Vercel's free plan, hourly on Pro) emails ONE reminder for carts left 1–25 hours ago, with a link back to `/cart` that refills the items (signed link, valid 14 days). Paying marks the cart as recovered. | `app/api/cart/*`, `app/api/cron/abandoned-carts/route.ts`, `vercel.json` |
| FAQ chat bubble | The pink bubble at the bottom right answers from the FAQ list in `data/faq.ts` (same list as the /faq page) plus the hours and contact details in `lib/site.ts`. It runs in the browser, needs no keys, and works on the static copy too. A "Chat with us on WhatsApp" button appears once `whatsapp` is filled in `lib/site.ts`. | `components/ChatBot.tsx`, `lib/chatbot.ts` |

### Step 1: Supabase migration

If your database was created before these automations, open **Supabase > SQL Editor** and run
`supabase/migrations/20261029_automations.sql` once. (New databases get it from `schema.sql`.) It adds:

- `products.low_stock_threshold` (default 5). The existing `products.stock` column is the stock count.
- the `decrement_stock()` function, which takes stock down safely when an order is paid
- the `carts` table for abandoned-cart reminders

Then set real stock numbers in **Table Editor > products > stock**. Change `low_stock_threshold` per product if you want.

### Step 2: Resend (emails)

1. Sign up at resend.com. Go to **Domains > Add domain** and add your domain (e.g. `contemporarygifts.ng`).
2. Add the DNS records Resend shows (SPF, DKIM) at your domain registrar. Wait until the domain shows **Verified**.
3. **API Keys > Create API key** (sending access). Copy it into `RESEND_API_KEY`.
4. Set `MAIL_FROM`, e.g. `Contemporary Gifts <orders@contemporarygifts.ng>`. It must use the verified domain.
5. Set `STORE_ALERT_EMAIL` to the inbox that should get new-order and low-stock emails.
6. Set `NEXT_PUBLIC_SITE_URL` to the live address, so the logo shows in emails and cart links work.

### Step 3: Termii (SMS)

1. Sign up at termii.com and fund the wallet.
2. **Sender ID > Request new ID**, e.g. `CGifts` (max 11 characters). Approval by the networks takes a few days.
3. Copy the API key from **API settings** into `TERMII_API_KEY` and the approved sender ID into `TERMII_SENDER_ID`.
4. Optional: `STORE_ALERT_PHONE` (owner's number) for low-stock texts. If customers on DND don't get texts, set `TERMII_CHANNEL=dnd`.

Phone numbers typed as `0801 234 5678`, `+234...` or `234...` are all accepted. To switch to another SMS company later,
add a provider next to `termii` in `lib/notify/sms.ts` (one `send` function) and set `SMS_PROVIDER`.

### Step 4: Vercel cron (abandoned carts)

1. Add `CRON_SECRET` in **Vercel > Project > Settings > Environment Variables** (any long random string, e.g. `openssl rand -hex 32`).
2. `vercel.json` already schedules `/api/cron/abandoned-carts`. Vercel sends the secret with each call, and
   the route refuses calls without it. You can see the runs under **Vercel > Project > Settings > Cron Jobs**.
3. The schedule is once a day (`0 9 * * *`, 10 AM Lagos), because Vercel's free Hobby plan only allows daily cron jobs
   (an hourly schedule makes the deploy fail there). The reminder window is 1–25 hours, so a daily run still catches every cart.
   On Vercel Pro, change the schedule to `0 * * * *` to check every hour.

To test it by hand: `curl -H "Authorization: Bearer $CRON_SECRET" https://YOUR-SITE/api/cron/abandoned-carts`.

### All the new environment variables

`RESEND_API_KEY`, `MAIL_FROM`, `MAIL_REPLY_TO` (optional), `STORE_ALERT_EMAIL`, `STORE_ALERT_PHONE` (optional),
`TERMII_API_KEY`, `TERMII_SENDER_ID`, `TERMII_CHANNEL` (optional), `SMS_PROVIDER` (optional), `CRON_SECRET`,
`CART_TOKEN_SECRET` (optional), `ABANDONED_CART_MIN_HOURS` / `ABANDONED_CART_MAX_HOURS` (optional). They are listed in `.env.example`.
Add them in Vercel, then redeploy.

### Editing the chat answers

Edit the questions and answers in the admin panel under **Content & FAQs** (the /faq page uses the same list; `data/faq.ts` is the default).
Hours, phone, email and WhatsApp come from the same page (defaults in `lib/site.ts`). Extra words the bot should understand (e.g. "ship" means delivery) are in `lib/chatbot.ts`.

## 5. Admin panel (`/admin`)

Open `https://YOUR-SITE/admin` (now: https://contemporary-gift.vercel.app/admin). It works well on a phone.

| Page | What you can do |
| --- | --- |
| Dashboard | Sales today and last 7 days (₦), order counts, new customers, abandoned carts, low-stock list, recent orders |
| Orders | Search, filter by status and date, open an order, change its status (pending, paid, processing, shipped, delivered, cancelled, refunded), resend the confirmation email |
| Products | Search/filter, add, edit, delete (products in past orders are hidden instead), price in ₦, old price, stock, low-stock level, category, photo upload, Featured / Best seller / Top rated / New / Special, visible or hidden |
| Categories | Add, rename, delete (only when no products use it) |
| Customers & users | Search, see each person's orders, change role (customer, staff, admin), disable/enable, delete (past orders are kept) |
| Abandoned carts | Unpaid saved carts, send a reminder now, mark recovered |
| Content & FAQs | Phone, WhatsApp number, email, address, opening hours, map, social links, homepage banner texts, the FAQ list (used by /faq and the chat bubble) |
| Settings | Delivery fee, free-delivery amount, default low-stock level, alert email and alert phone |

**Roles.** `admin` can do everything. `staff` can do everything except Customers & users and Settings. `customer` can't open the panel.
Every `/api/admin/*` route checks the signed-in user's role on the server before it reads or changes anything; the
service role key stays on the server.

**Demo mode.** While the Supabase keys are not set, `/admin` runs on the demo products with sample orders, customers and carts.
Sign in with `admin@demo` / `demo1234` (shown on the sign-in page only in demo mode). Changes are kept in that browser only
("Reset demo data" in the menu starts over). Once Supabase is connected, the demo login disappears.

### Switching the admin panel on for real

1. Do steps 1 (Supabase) above, including the automations migration, and add the Supabase env vars in Vercel. Redeploy.
2. In **Supabase > SQL Editor**, run `supabase/migrations/20261029_admin.sql`. It adds the `profiles` table with the
   `role` column (customer / staff / admin), the `faqs` and `settings` tables, and the public **`product-images`** storage bucket
   for product photos.
3. On the live site, go to **Account** and create your login (confirm the email if Supabase asks).
4. Make yourself admin. In **SQL Editor** run (with your email):

   ```sql
   update public.profiles set role = 'admin' where email = 'you@example.com';
   ```

5. Open `/admin` and sign in with that email and password. Give staff accounts their role from **Customers & users**.

Optional: under Settings, fill in the alert email/phone (otherwise `STORE_ALERT_EMAIL` / `STORE_ALERT_PHONE` are used).
"Resend confirmation" and "Send reminder now" need the email keys (`RESEND_API_KEY`, `MAIL_FROM`) and, for reminders,
`NEXT_PUBLIC_SITE_URL` and `CRON_SECRET`. No new environment variables are needed for the admin panel itself.

Prices: the panel takes prices in ₦ and works in whole kobo internally, so ₦2,916.67 is stored exactly
(the `price` column stays `numeric(12,2)` Naira, which the checkout already uses). Saved changes show on the shop at once.

## 6. Delivery with Chowdeck (riders + live delivery fees)

How it works for the customer: in the cart they type their delivery address (or tap **Use my current location**).
The shop asks Chowdeck Relay for a live price from your store to that address and shows it as the delivery fee
(price held for 15 minutes; checkout re-prices automatically after that). When they pay, the server re-checks that
price (it is signed, so it can't be edited in the browser), saves the order and books a Chowdeck rider straight away.
The thank-you screen and the confirmation email/SMS carry the live tracking link, and `/order/<reference>` shows the
delivery status (it updates by itself). The customer also gets an email when the rider picks up and when it's delivered.

Without Chowdeck connected, or if Chowdeck can't price an address, checkout uses the **flat delivery fee** from
Admin > Settings and says it's an estimate. The site keeps working either way.

### What you need to do (once)

1. **Chowdeck business account**: sign up at https://dashboard.chowdeck.com.
2. **API key**: Chowdeck dashboard > **Settings > Developer**. Copy the API key (and the webhook secret if it shows one).
3. **Put the key in the shop**, either way works:
   - Phone-friendly: open `/admin` > **Settings** > **Chowdeck delivery**, paste the key, tap **Save key**, then
     **Test connection** (it reads your wallet balance; nothing is charged). This needs the Supabase database connected
     (sections 1 and 5). The key is stored on the server only; the panel only ever shows its last 4 characters.
   - Or in Vercel: Project > Settings > Environment Variables > `CHOWDECK_API_KEY` (and `CHOWDECK_WEBHOOK_SECRET`), then redeploy.
4. **Webhook URL**: in the same Chowdeck Developer page set the webhook URL to
   `https://contemporary-gift.vercel.app/api/chowdeck/webhook` (or your own domain + `/api/chowdeck/webhook`;
   the admin panel shows the exact one with a Copy button).
5. **Fund the Relay wallet**: rider fees come out of it. Admin > Settings shows the balance and your top-up bank
   account (bank transfer). Set the **low-balance alert** (default ₦10,000) to get an email before it runs out.
6. **Pickup point**: Admin > Settings > **Pickup & booking**: store address (and, if you're at the store, tap
   **use this device's location** for exact coordinates), pickup contact name and phone (the rider calls it). Save.
7. **Database columns**: run `supabase/migrations/20261031_chowdeck_delivery.sql` in Supabase > SQL Editor.
   (Until you do, orders still save; they just don't store delivery details.)

### Day to day

- **Admin > Orders** shows a delivery badge per order. Open an order for the Delivery card: Chowdeck status,
  what the customer paid vs what Chowdeck charged, the tracking link, and buttons to **Book rider / Retry booking**,
  **Refresh status**, **Cancel delivery** (with a reason; Chowdeck refunds the wallet) and **Request redelivery**
  (shows the fee first). The status filter has **Rider booking failed**.
- If a booking fails (wallet too low, address outside Chowdeck's area, Chowdeck down) the order is still saved and
  paid, it's marked **Booking failed** or **Wallet low – not booked**, and you get an email with the reason. Top up
  or fix it, then press **Retry booking**.
- Before every booking the shop checks the wallet covers the fee (as Chowdeck recommends).
- Switches in Settings: **Use Chowdeck for delivery** (off = flat fee for everyone) and **Book the rider automatically
  when paid** (off = book from the order screen when the package is ready).
- **Free delivery from** still applies: the customer pays nothing and the store pays the rider fee from the wallet.

### Files

`lib/chowdeck.ts` (API client), `lib/delivery.ts` (quotes, signed quote tokens, booking, alerts),
`lib/delivery-updates.ts` (status updates + emails), `lib/delivery-status.ts` / `lib/delivery-settings.ts` (shared words and settings),
`app/api/delivery/quote` (checkout price), `app/api/paystack/verify` (payment check + booking),
`app/api/chowdeck/webhook` (status events), `app/api/orders/track` + `app/order/[reference]` (customer status page),
`app/api/admin/delivery` (settings, key, wallet, order actions), `components/admin/ChowdeckSettings.tsx`, `components/admin/DeliveryCard.tsx`.

Notes from Chowdeck's docs: API base `https://api.chowdeck.com` (the guides also mention `api.relay.chowdeck.com`, which
doesn't resolve; set `CHOWDECK_BASE_URL` if Chowdeck tells you otherwise). No sandbox/test host is documented, so the
first real booking is a real rider: test with a cheap order to an address near the store and cancel it from the admin
panel if needed. Fee quotes expire (no time given in the docs); the shop re-quotes automatically when Chowdeck says a
quote expired.

## Tests

```bash
npm test
```

Checks the pages, viewport tags, product data, images and that no placeholder text is left in the build (run `npm run build:static` first),
plus unit tests for stock, low-stock alerts, cart links, chat answers, SMS numbers, the order email, the admin role guard and kobo prices (`npm run test:unit`).

## Photo credits

Product and banner photos are from Pexels (free for commercial use, https://www.pexels.com/license/). The photo IDs are listed in `public/images/CREDITS.md`.
