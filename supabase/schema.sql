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
