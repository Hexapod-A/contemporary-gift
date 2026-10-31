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
