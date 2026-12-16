-- =============================================================================
-- Stripe-backed direct store catalog & orders (purely additive)
-- Existing affiliate table `public.products` is intentionally untouched.
--
-- Amounts are stored as `bigint` in Stripe minor units:
--   - usd: cents (e.g. $29.00 -> 2900)
--   - cop: centavos (Stripe treats COP as a 2-decimal currency; e.g. 120000 COP -> 12000000)
-- =============================================================================

-- 1) store_products
create table public.store_products (
  id                uuid primary key default gen_random_uuid(),
  slug              text not null unique
                    check (char_length(slug) between 1 and 120 and slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name              text not null check (char_length(name) between 1 and 200),
  description       text check (description is null or char_length(description) <= 4000),
  type              text not null check (type in ('access', 'physical', 'subscription')),
  status            text not null default 'draft' check (status in ('draft', 'active', 'archived')),
  sort              int not null default 0,
  seo_title         text check (seo_title is null or char_length(seo_title) <= 160),
  seo_description   text check (seo_description is null or char_length(seo_description) <= 320),
  access_months     int check (access_months is null or access_months between 1 and 120),
  requires_shipping boolean not null default false,
  stock             int check (stock is null or stock >= 0),
  weight_grams      int check (weight_grams is null or weight_grams >= 0),
  stripe_product_id text unique,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  updated_by        uuid references auth.users (id) on delete set null
);

create index store_products_status_sort_idx on public.store_products (status, sort, created_at desc);
create index store_products_updated_by_idx  on public.store_products (updated_by);

create trigger store_products_updated_at
  before update on public.store_products
  for each row execute function public.set_updated_at();

-- 2) store_product_prices
--    `amount` is integer minor units (USD cents / COP centavos per Stripe).
--    `currency` is lowercase ('usd', 'cop') to match Stripe payloads.
create table public.store_product_prices (
  id              uuid primary key default gen_random_uuid(),
  product_id      uuid not null references public.store_products (id) on delete cascade,
  stripe_price_id text not null unique,
  amount          bigint not null check (amount > 0),
  currency        text not null check (currency in ('usd', 'cop')),
  interval        text check (interval is null or interval in ('month', 'year')),
  active          boolean not null default true,
  created_at      timestamptz not null default now()
);

create index store_product_prices_product_active_idx
  on public.store_product_prices (product_id, active);

-- At most one active price per (product_id, currency)
create unique index store_product_prices_one_active_per_currency_idx
  on public.store_product_prices (product_id, currency)
  where active = true;

-- 3) store_product_images
create table public.store_product_images (
  id         uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.store_products (id) on delete cascade,
  r2_key     text not null check (char_length(r2_key) between 1 and 300 and r2_key ~ '^products/'),
  alt        text not null default '' check (char_length(alt) <= 200),
  sort       int not null default 0,
  created_at timestamptz not null default now()
);

create index store_product_images_product_sort_idx
  on public.store_product_images (product_id, sort);

-- 4) store_orders
create table public.store_orders (
  id                         uuid primary key default gen_random_uuid(),
  product_id                 uuid references public.store_products (id) on delete set null,
  price_id                   uuid references public.store_product_prices (id) on delete set null,
  stripe_checkout_session_id text not null unique,
  stripe_payment_intent_id   text,
  user_id                    uuid references auth.users (id) on delete set null,
  email                      text not null,
  quantity                   int not null default 1 check (quantity between 1 and 20),
  amount                     bigint not null check (amount >= 0),
  currency                   text not null check (currency in ('usd', 'cop')),
  status                     text not null check (status in ('paid', 'refunded', 'disputed', 'canceled')),
  needs_manual_review        boolean not null default false,
  review_reason              text check (review_reason is null or char_length(review_reason) <= 200),
  shipping                   jsonb,
  ph_distinct_id             text,
  disputed_at                timestamptz,
  refunded_at                timestamptz,
  created_at                 timestamptz not null default now(),
  updated_at                 timestamptz not null default now()
);

create index store_orders_user_idx           on public.store_orders (user_id, created_at desc);
create index store_orders_product_idx        on public.store_orders (product_id);
create index store_orders_price_idx          on public.store_orders (price_id);
create index store_orders_status_idx         on public.store_orders (status, created_at desc);
create index store_orders_payment_intent_idx on public.store_orders (stripe_payment_intent_id)
  where stripe_payment_intent_id is not null;

create trigger store_orders_updated_at
  before update on public.store_orders
  for each row execute function public.set_updated_at();

-- =============================================================================
-- 5) Privileges & Row Level Security
--    All writes strictly via service_role (admin server routes with
--    `import "server-only"` after role check, and stripe-webhook).
-- =============================================================================
revoke insert, update, delete on public.store_products       from anon, authenticated;
revoke insert, update, delete on public.store_product_prices from anon, authenticated;
revoke insert, update, delete on public.store_product_images from anon, authenticated;
revoke select, insert, update, delete on public.store_orders from anon;
revoke insert, update, delete on public.store_orders         from authenticated;

alter table public.store_products       enable row level security;
alter table public.store_product_prices enable row level security;
alter table public.store_product_images enable row level security;
alter table public.store_orders         enable row level security;

-- store_products
create policy "active store products readable (anon)"
  on public.store_products for select to anon
  using (status = 'active');

create policy "store products readable (authenticated)"
  on public.store_products for select to authenticated
  using (status = 'active' or public.is_admin());

-- store_product_prices
create policy "active store product prices readable (anon)"
  on public.store_product_prices for select to anon
  using (
    active = true
    and exists (
      select 1 from public.store_products p
      where p.id = product_id and p.status = 'active'
    )
  );

create policy "store product prices readable (authenticated)"
  on public.store_product_prices for select to authenticated
  using (
    (
      active = true
      and exists (
        select 1 from public.store_products p
        where p.id = product_id and p.status = 'active'
      )
    )
    or public.is_admin()
  );

-- store_product_images
create policy "active store product images readable (anon)"
  on public.store_product_images for select to anon
  using (
    exists (
      select 1 from public.store_products p
      where p.id = product_id and p.status = 'active'
    )
  );

create policy "store product images readable (authenticated)"
  on public.store_product_images for select to authenticated
  using (
    exists (
      select 1 from public.store_products p
      where p.id = product_id and p.status = 'active'
    )
    or public.is_admin()
  );

-- store_orders
create policy "store orders readable (authenticated)"
  on public.store_orders for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

-- =============================================================================
-- 6) SECURITY DEFINER helpers (search_path = '', service_role only)
-- =============================================================================

-- Audit helper: verifies actor is in public.admins (when non-null) and writes to public.audit_log
create or replace function public.log_admin_audit(
  p_actor      uuid,
  p_table_name text,
  p_row_id     text,
  p_action     text,
  p_old_data   jsonb default null,
  p_new_data   jsonb default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_actor is not null and not exists (
    select 1 from public.admins a where a.user_id = p_actor
  ) then
    raise exception 'forbidden';
  end if;

  insert into public.audit_log (table_name, row_id, action, actor, old_data, new_data)
  values (p_table_name, p_row_id, p_action, p_actor, p_old_data, p_new_data);
end;
$$;

revoke all on function public.log_admin_audit(uuid, text, text, text, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.log_admin_audit(uuid, text, text, text, jsonb, jsonb) to service_role;

-- Atomic physical stock decrement for stripe-webhook (uses store_orders.quantity).
-- Returns 'decremented', 'untracked' (stock is null), 'out_of_stock' (stock < qty), or 'not_found'.
create or replace function public.decrement_store_product_stock(
  p_product_id uuid,
  p_quantity   int default 1
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_stock int;
begin
  if p_quantity is null or p_quantity < 1 then
    raise exception 'invalid quantity';
  end if;

  select sp.stock into v_stock
  from public.store_products sp
  where sp.id = p_product_id
  for update;

  if not found then
    return 'not_found';
  end if;

  if v_stock is null then
    return 'untracked';
  end if;

  update public.store_products
  set stock = stock - p_quantity
  where id = p_product_id
    and stock >= p_quantity;

  if found then
    return 'decremented';
  end if;

  return 'out_of_stock';
end;
$$;

revoke all on function public.decrement_store_product_stock(uuid, int) from public, anon, authenticated;
grant execute on function public.decrement_store_product_stock(uuid, int) to service_role;
