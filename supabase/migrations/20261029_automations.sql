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
