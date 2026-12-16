-- Per-product specifications (measurements, characteristics, policies)
-- and order fulfillment tracking (status, carrier, tracking number).
-- Additive & idempotent; no existing RLS policies weakened.

alter table public.store_products
  add column if not exists measurements text,
  add column if not exists characteristics jsonb not null default '[]'::jsonb,
  add column if not exists shipping_returns_policy text,
  add column if not exists care_instructions text,
  add column if not exists why_we_made_it text;

alter table public.store_orders
  add column if not exists fulfillment_status text not null default 'unfulfilled',
  add column if not exists tracking_number text,
  add column if not exists carrier text,
  add column if not exists shipped_at timestamptz,
  add column if not exists delivered_at timestamptz,
  add column if not exists internal_notes text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'store_orders_fulfillment_status_check'
  ) then
    alter table public.store_orders
      add constraint store_orders_fulfillment_status_check
      check (fulfillment_status in ('unfulfilled', 'shipped', 'delivered'));
  end if;
end
$$;
