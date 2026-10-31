-- Contemporary Gift: full Supabase setup. Paste ALL of this into Supabase > SQL Editor > New query > Run.
-- Then sign up on the site with your admin email and run the last line at the bottom.


-- ===== supabase/schema.sql =====
-- Contemporary Gift database schema. Run this first in Supabase > SQL Editor.

create table if not exists public.categories (
  id bigint generated always as identity primary key,
  slug text unique not null,
  name text not null,
  created_at timestamptz default now()
);

create table if not exists public.products (
  id bigint generated always as identity primary key,
  slug text unique not null,
  name text not null,
  category_slug text references public.categories(slug) on update cascade,
  price numeric(12,2) not null,      -- Naira, with kobo (e.g. 2916.67)
  old_price numeric(12,2),           -- Naira, optional "was" price
  image text not null,               -- /images/products/... or a full https URL
  rating smallint default 5,
  description text,
  tags text[] default '{}',          -- featured, new, bestseller, toprated, special
  stock integer default 0,           -- units in stock; goes down when an order is paid
  low_stock_threshold integer not null default 5, -- email the owner when stock drops to this
  active boolean default true,
  created_at timestamptz default now()
);

create table if not exists public.orders (
  id bigint generated always as identity primary key,
  reference text unique not null,     -- Paystack reference
  user_id uuid references auth.users(id),
  email text not null,
  customer_name text,
  phone text,
  address text,
  amount numeric(12,2) not null,      -- Naira
  status text not null default 'pending', -- pending | paid | failed
  paid_at timestamptz,
  created_at timestamptz default now()
);

create table if not exists public.order_items (
  id bigint generated always as identity primary key,
  order_id bigint references public.orders(id) on delete cascade,
  product_id bigint references public.products(id),
  product_name text not null,
  unit_price numeric(12,2) not null,  -- Naira
  quantity integer not null check (quantity > 0)
);

-- Row level security: anyone can read the catalogue; customers see only their own orders.
-- Orders are written by the server (service role) after Paystack confirms payment.
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

create policy "Public read categories" on public.categories for select using (true);
create policy "Public read active products" on public.products for select using (active);
create policy "Customers read own orders" on public.orders for select using (auth.uid() = user_id);
create policy "Customers read own order items" on public.order_items for select
  using (exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()));

-- Automations (also in supabase/migrations/20261029_automations.sql for existing databases).

-- Low-stock alerts: each product's alert level (stock itself is the existing "stock" column).
alter table public.products add column if not exists low_stock_threshold integer not null default 5; -- no-op on a fresh database

-- Takes a paid quantity off stock in one step (never below 0) and reports before/after.
create or replace function public.decrement_stock(p_product_id bigint, p_qty integer)
returns table (name text, stock_before integer, stock_after integer, low_stock_threshold integer)
language plpgsql security definer set search_path = public as $$
begin
  return query
  with old as (select p.id, p.stock from public.products p where p.id = p_product_id for update)
  update public.products p
     set stock = greatest(0, coalesce(old.stock, 0) - greatest(p_qty, 0))
    from old
   where p.id = old.id
  returning p.name, coalesce(old.stock, 0), p.stock, p.low_stock_threshold;
end $$;
revoke all on function public.decrement_stock(bigint, integer) from public, anon, authenticated;

-- Abandoned-cart follow-up: one saved cart per email (signed-in customers or checkout visitors).
create table if not exists public.carts (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,          -- lower-case
  user_id uuid references auth.users(id) on delete set null,
  customer_name text,
  items jsonb not null default '[]',   -- [{id, slug, name, price, image, qty}]
  updated_at timestamptz not null default now(),
  reminded_at timestamptz,             -- set when the one reminder email went out
  recovered_at timestamptz,            -- set when they paid
  created_at timestamptz default now()
);
create index if not exists carts_due_idx on public.carts (updated_at) where reminded_at is null and recovered_at is null;
-- Only the server (service role) reads and writes carts; no public policies.
alter table public.carts enable row level security;


-- ===== supabase/migrations/20261029_admin.sql =====
-- Admin panel: roles, customer accounts, editable content and store settings.
-- Run once in Supabase > SQL Editor (after schema.sql and the automations migration). Safe to run again.

-- 1. Profiles: one row per login, with a role. customer | staff | admin
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  phone text,
  role text not null default 'customer',
  disabled boolean not null default false,
  created_at timestamptz default now()
);
alter table public.profiles add column if not exists role text not null default 'customer';
alter table public.profiles add column if not exists disabled boolean not null default false;
alter table public.profiles add column if not exists email text;
alter table public.profiles add column if not exists full_name text;
alter table public.profiles add column if not exists phone text;
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('customer', 'staff', 'admin'));

alter table public.profiles enable row level security;
drop policy if exists "Read own profile" on public.profiles;
create policy "Read own profile" on public.profiles for select using (auth.uid() = id);
-- No insert/update/delete policies: only the server (service role) can change roles.

-- New sign-ups get a profile automatically.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, phone)
  values (new.id, new.email, new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'phone')
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Accounts that already exist get a profile too.
insert into public.profiles (id, email, full_name, created_at)
select u.id, u.email, u.raw_user_meta_data->>'full_name', u.created_at from auth.users u
on conflict (id) do nothing;

-- Deleting a customer keeps their past orders (the link to the account is cleared).
alter table public.orders drop constraint if exists orders_user_id_fkey;
alter table public.orders add constraint orders_user_id_fkey foreign key (user_id) references auth.users(id) on delete set null;
-- Order status: pending | paid | processing | shipped | delivered | cancelled | refunded (| failed)
alter table public.orders add column if not exists updated_at timestamptz default now();

-- 2. FAQs (the /faq page and the chat bubble). Empty table = the list in data/faq.ts is used.
create table if not exists public.faqs (
  id bigint generated always as identity primary key,
  question text not null,
  answer text not null,
  sort integer not null default 0,
  created_at timestamptz default now()
);
alter table public.faqs enable row level security;
drop policy if exists "Public read faqs" on public.faqs;
create policy "Public read faqs" on public.faqs for select using (true);

-- 3. Settings. key 'site' = contact details, hours, WhatsApp, delivery fee, homepage texts (public).
--    key 'private' = alert email/phone and the default low-stock level (server only).
--    Anything not saved here falls back to lib/site.ts.
create table if not exists public.settings (
  key text primary key,
  value jsonb not null default '{}',
  updated_at timestamptz default now()
);
alter table public.settings enable row level security;
drop policy if exists "Public read site settings" on public.settings;
create policy "Public read site settings" on public.settings for select using (key = 'site');

-- 4. Product photos uploaded from the admin panel (public bucket, uploads go through the server).
insert into storage.buckets (id, name, public) values ('product-images', 'product-images', true)
on conflict (id) do nothing;

-- 5. Make yourself admin (sign up on the site's Account page first, then run with your email):
-- update public.profiles set role = 'admin' where email = 'you@example.com';


-- ===== supabase/migrations/20261029_automations.sql =====
-- Contemporary Gift: order emails/SMS, low-stock alerts and abandoned-cart follow-up.
-- Run once in Supabase > SQL Editor on a database that already has schema.sql.
-- Safe to run again.

-- Low-stock alerts: each product's alert level (stock itself is the existing "stock" column).
alter table public.products add column if not exists low_stock_threshold integer not null default 5;

-- Takes a paid quantity off stock in one step (never below 0) and reports before/after.
create or replace function public.decrement_stock(p_product_id bigint, p_qty integer)
returns table (name text, stock_before integer, stock_after integer, low_stock_threshold integer)
language plpgsql security definer set search_path = public as $$
begin
  return query
  with old as (select p.id, p.stock from public.products p where p.id = p_product_id for update)
  update public.products p
     set stock = greatest(0, coalesce(old.stock, 0) - greatest(p_qty, 0))
    from old
   where p.id = old.id
  returning p.name, coalesce(old.stock, 0), p.stock, p.low_stock_threshold;
end $$;
revoke all on function public.decrement_stock(bigint, integer) from public, anon, authenticated;

-- Abandoned-cart follow-up: one saved cart per email (signed-in customers or checkout visitors).
create table if not exists public.carts (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,          -- lower-case
  user_id uuid references auth.users(id) on delete set null,
  customer_name text,
  items jsonb not null default '[]',   -- [{id, slug, name, price, image, qty}]
  updated_at timestamptz not null default now(),
  reminded_at timestamptz,             -- set when the one reminder email went out
  recovered_at timestamptz,            -- set when they paid
  created_at timestamptz default now()
);
create index if not exists carts_due_idx on public.carts (updated_at) where reminded_at is null and recovered_at is null;
-- Only the server (service role) reads and writes carts; no public policies.
alter table public.carts enable row level security;

-- Starting alert level for the current products (change per product any time).
update public.products set low_stock_threshold = 5 where low_stock_threshold is null;


-- ===== supabase/migrations/20261031_chowdeck_delivery.sql =====
-- Chowdeck Relay delivery: live delivery fees at checkout, riders booked when an order is paid,
-- delivery status from the Chowdeck webhook.
-- Run once in Supabase > SQL Editor (after schema.sql and the earlier migrations). Safe to run again.

alter table public.orders add column if not exists delivery_provider text;          -- chowdeck | flat
alter table public.orders add column if not exists delivery_status text;            -- not_booked | booking | booking_failed | preparing | awaiting_pickup | picked | in_transit | arrived | completed | success | rejected | cancelled
alter table public.orders add column if not exists delivery_fee numeric(12,2);      -- Naira the customer paid for delivery
alter table public.orders add column if not exists delivery_cost numeric(12,2);     -- Naira Chowdeck charges the store (Relay wallet)
alter table public.orders add column if not exists chowdeck_fee_id text;            -- fee quote id used to book
alter table public.orders add column if not exists chowdeck_delivery_id text;
alter table public.orders add column if not exists chowdeck_reference text;         -- delivery reference (we send the order's own reference)
alter table public.orders add column if not exists tracking_url text;
alter table public.orders add column if not exists delivery_error text;             -- last booking/cancel error, shown in the admin panel
alter table public.orders add column if not exists delivery_lat double precision;   -- customer's pin, when they shared their location
alter table public.orders add column if not exists delivery_lng double precision;
alter table public.orders add column if not exists delivery_note text;              -- note for the rider
alter table public.orders add column if not exists delivery_updated_at timestamptz;
alter table public.orders add column if not exists delivery_notified text;          -- which status emails went out (on_the_way,delivered)
alter table public.orders add column if not exists delivery_events jsonb not null default '[]';

create index if not exists orders_chowdeck_reference_idx on public.orders (chowdeck_reference);
create index if not exists orders_chowdeck_delivery_id_idx on public.orders (chowdeck_delivery_id);
create index if not exists orders_delivery_status_idx on public.orders (delivery_status);

-- Delivery settings (pickup address, Chowdeck on/off) are saved from Admin > Settings in the
-- settings table under key 'delivery'. That row is server-only: the existing policy only lets the
-- public read key 'site'.


-- ===== supabase/seed.sql =====
-- Product catalogue (same items as data/products.ts). Run after schema.sql.
-- Clears the old demo rows first so a re-run leaves exactly these products.
delete from public.products where slug not in ('ribena-blackcurrant-1-5l', 'samyang-original-buldak-cup-70g', 'nongshim-shin-ramyun-cup-68g', 'walkers-seriously-salt-vinegar-25g', 'walkers-supreme-prawn-cocktail-25g', 'walkers-glorious-cheese-onion-25g', 'maryland-minis-choc-chip-19-8g');
delete from public.categories where slug not in ('fruits-vegetables', 'dairy-products', 'package-foods', 'beverage', 'health-wellness') and slug not in (select category_slug from public.products);

insert into public.categories (slug, name) values
  ('fruits-vegetables', 'Fruits & Vegetables'),
  ('dairy-products', 'Dairy Products'),
  ('package-foods', 'Package Foods'),
  ('beverage', 'Beverage'),
  ('health-wellness', 'Health & Wellness')
on conflict (slug) do update set name = excluded.name;

insert into public.products (slug, name, category_slug, price, old_price, image, rating, description, tags, stock, low_stock_threshold) values
  ('ribena-blackcurrant-1-5l', 'Ribena Blackcurrant 1.5L', 'beverage', 8000, null, '/images/products/ribena-blackcurrant-1-5l.jpg', 5, 'Ribena Blackcurrant squash, 1.5L bottle. Dilute with water to taste. Imported from the UK.', '{featured,new}', 24, 5),
  ('samyang-original-buldak-cup-70g', 'Samyang Original Buldak Spicy Ramen Hot Chicken Flavor Cup 70G', 'package-foods', 2916.67, null, '/images/products/samyang-original-buldak-cup-70g.jpg', 5, 'Samyang Buldak hot chicken flavour ramen in a 70g cup. Add hot water, wait, drain and stir in the sauce.', '{featured,new}', 40, 5),
  ('nongshim-shin-ramyun-cup-68g', 'Nongshim Shin Ramyun Cup 68G', 'package-foods', 2833.33, null, '/images/products/nongshim-shin-ramyun-cup-68g.jpg', 5, 'Nongshim Shin Ramyun spicy noodle soup in a 68g cup. Ready in 3 minutes with hot water.', '{featured,new}', 40, 5),
  ('walkers-seriously-salt-vinegar-25g', 'Walkers Seriously Salt & Vinegar 25G', 'package-foods', 916.67, null, '/images/products/walkers-seriously-salt-vinegar-25g.jpg', 5, 'Walkers Seriously Salt & Vinegar crisps, 25g bag. A UK favourite.', '{special,bestseller,toprated}', 60, 5),
  ('walkers-supreme-prawn-cocktail-25g', 'Walkers Supreme Prawn Cocktail 25G', 'package-foods', 916.67, null, '/images/products/walkers-supreme-prawn-cocktail-25g.jpg', 5, 'Walkers Supreme Prawn Cocktail crisps, 25g bag. A UK favourite.', '{bestseller,toprated,special}', 60, 5),
  ('walkers-glorious-cheese-onion-25g', 'Walkers Glorious Cheese & Onion 25G', 'package-foods', 916.67, null, '/images/products/walkers-glorious-cheese-onion-25g.jpg', 5, 'Walkers Glorious Cheese & Onion crisps, 25g bag. A UK favourite.', '{bestseller,toprated,special}', 60, 5),
  ('maryland-minis-choc-chip-19-8g', 'Maryland Minis Choc Chip 19.8G', 'package-foods', 658.33, null, '/images/products/maryland-minis-choc-chip-19-8g.jpg', 5, 'Maryland Minis Choc Chip cookies, 19.8g snack bag. Crunchy mini cookies with chocolate chips.', '{bestseller,toprated,special}', 60, 5)
on conflict (slug) do update set name = excluded.name, category_slug = excluded.category_slug, price = excluded.price, image = excluded.image, description = excluded.description, tags = excluded.tags, stock = excluded.stock, low_stock_threshold = excluded.low_stock_threshold;


-- ===== Make yourself admin (after signing up on the site) =====
-- update public.profiles set role = 'admin' where email = 'YOUR_EMAIL_HERE';
