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
