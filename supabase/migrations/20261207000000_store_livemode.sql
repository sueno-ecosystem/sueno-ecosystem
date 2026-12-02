-- Add Stripe livemode flag to store_products, store_product_prices, and store_orders
-- so test (sandbox) and live (production) Stripe objects are strictly isolated
-- within the single shared database.
--
-- Convention:
--   rk_test_* / sk_test_* -> livemode = false
--   rk_live_* / sk_live_* -> livemode = true

alter table public.store_products
  add column if not exists livemode boolean not null default false;

alter table public.store_product_prices
  add column if not exists livemode boolean not null default false;

alter table public.store_orders
  add column if not exists livemode boolean not null default false;

-- Composite indexes for mode-filtered catalog, price, and order queries
create index if not exists store_products_livemode_status_sort_idx
  on public.store_products (livemode, status, sort, created_at desc);

create index if not exists store_product_prices_livemode_product_active_idx
  on public.store_product_prices (livemode, product_id, active);

create index if not exists store_orders_livemode_status_idx
  on public.store_orders (livemode, status, created_at desc);

-- Helper for stripe-webhook (service_role only): verifies that a UUID corresponds
-- to an existing auth.users row before setting store_orders.user_id.
create or replace function public.auth_user_exists(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from auth.users u where u.id = p_user_id);
$$;

revoke all on function public.auth_user_exists(uuid) from public, anon, authenticated;
grant execute on function public.auth_user_exists(uuid) to service_role;
