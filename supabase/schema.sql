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
  stock integer default 0,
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
