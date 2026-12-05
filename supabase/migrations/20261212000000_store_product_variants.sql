-- =============================================================================
-- Product Variants (product -> options -> option_values -> variants)
-- Single source of truth for prices: store_product_prices (variant_id set).
-- Supports negative stock when allow_backorder = true, strict integrity triggers,
-- livemode isolation, and restock requests.
-- =============================================================================

-- 1) store_product_options (max 3 per product, position 1..3)
create table public.store_product_options (
  id         uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.store_products (id) on delete cascade,
  name       text not null check (char_length(trim(name)) between 1 and 60),
  position   int not null check (position between 1 and 3),
  created_at timestamptz not null default now(),
  unique (product_id, position)
);

create unique index store_product_options_product_name_idx
  on public.store_product_options (product_id, lower(name));

-- 2) store_product_option_values
create table public.store_product_option_values (
  id         uuid primary key default gen_random_uuid(),
  option_id  uuid not null references public.store_product_options (id) on delete cascade,
  value      text not null check (char_length(trim(value)) between 1 and 60),
  position   int not null default 0,
  swatch_hex text check (swatch_hex is null or swatch_hex ~ '^#[0-9A-Fa-f]{6}$'),
  created_at timestamptz not null default now()
);

create unique index store_product_option_values_option_val_idx
  on public.store_product_option_values (option_id, lower(value));
create index store_product_option_values_option_pos_idx
  on public.store_product_option_values (option_id, position);

-- 3) store_product_variants (prices live exclusively in store_product_prices)
create table public.store_product_variants (
  id                  uuid primary key default gen_random_uuid(),
  product_id          uuid not null references public.store_products (id) on delete cascade,
  title               text not null check (char_length(trim(title)) between 1 and 160),
  is_default          boolean not null default false,
  has_custom_price    boolean not null default false,
  sku                 text check (sku is null or (char_length(sku) between 1 and 80 and sku ~ '^[A-Za-z0-9._-]+$')),
  stock               int not null default 0,
  track_inventory     boolean not null default true,
  allow_backorder     boolean not null default false,
  low_stock_threshold int not null default 5 check (low_stock_threshold >= 0),
  image_id            uuid references public.store_product_images (id) on delete set null,
  active              boolean not null default true,
  position            int not null default 0,
  stripe_product_id   text unique,
  livemode            boolean not null default false,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint store_product_variants_stock_check check (stock >= 0 or allow_backorder)
);

create index store_product_variants_product_pos_idx
  on public.store_product_variants (product_id, position, created_at);
create index store_product_variants_livemode_idx
  on public.store_product_variants (livemode, active);
create unique index store_product_variants_sku_livemode_idx
  on public.store_product_variants (lower(sku), livemode)
  where sku is not null;
create unique index store_product_variants_one_default_idx
  on public.store_product_variants (product_id)
  where is_default = true;

create trigger store_product_variants_updated_at
  before update on public.store_product_variants
  for each row execute function public.set_updated_at();

-- Integrity trigger on store_product_variants:
--   1. variant.livemode must equal parent store_products.livemode
--   2. image_id (when set) must belong to the same product_id
create or replace function public.store_product_variants_check_integrity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_product_livemode boolean;
  v_image_product_id uuid;
begin
  select sp.livemode into v_product_livemode
  from public.store_products sp
  where sp.id = new.product_id;

  if not found then
    raise exception 'Parent store_product not found';
  end if;

  if new.livemode is distinct from v_product_livemode then
    raise exception 'Variant livemode must match parent product livemode';
  end if;

  if new.image_id is not null then
    select img.product_id into v_image_product_id
    from public.store_product_images img
    where img.id = new.image_id;

    if not found or v_image_product_id <> new.product_id then
      raise exception 'Variant image_id must belong to the same product';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.store_product_variants_check_integrity() from public, anon, authenticated;

create trigger store_product_variants_integrity
  before insert or update on public.store_product_variants
  for each row execute function public.store_product_variants_check_integrity();

-- 4) Normalized join: variant <-> option_value
create table public.store_product_variant_values (
  variant_id      uuid not null references public.store_product_variants (id) on delete cascade,
  option_value_id uuid not null references public.store_product_option_values (id) on delete cascade,
  primary key (variant_id, option_value_id)
);

create index store_product_variant_values_opt_val_idx
  on public.store_product_variant_values (option_value_id);

-- Integrity trigger on store_product_variant_values:
--   1. option_value must belong to an option of the same product as variant_id
--   2. at most one value per option per variant
create or replace function public.store_product_variant_values_check_integrity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_variant_product uuid;
  v_option_id       uuid;
  v_option_product  uuid;
begin
  select v.product_id into v_variant_product
  from public.store_product_variants v
  where v.id = new.variant_id;

  if not found then
    raise exception 'Variant not found';
  end if;

  select ov.option_id, o.product_id
    into v_option_id, v_option_product
  from public.store_product_option_values ov
  join public.store_product_options o on o.id = ov.option_id
  where ov.id = new.option_value_id;

  if not found or v_option_product <> v_variant_product then
    raise exception 'Option value must belong to the same product as the variant';
  end if;

  if exists (
    select 1
    from public.store_product_variant_values vv
    join public.store_product_option_values ov on ov.id = vv.option_value_id
    where vv.variant_id = new.variant_id
      and ov.option_id = v_option_id
      and vv.option_value_id <> new.option_value_id
  ) then
    raise exception 'Variant already has a value for this option';
  end if;

  return new;
end;
$$;

revoke all on function public.store_product_variant_values_check_integrity() from public, anon, authenticated;

create trigger store_product_variant_values_integrity
  before insert or update on public.store_product_variant_values
  for each row execute function public.store_product_variant_values_check_integrity();

-- 5) Extend store_product_prices with variant_id (single source of truth for checkout prices)
alter table public.store_product_prices
  add column if not exists variant_id uuid references public.store_product_variants (id) on delete cascade;

drop index if exists public.store_product_prices_one_active_per_currency_idx;

create unique index store_product_prices_one_active_variant_currency_idx
  on public.store_product_prices (variant_id, currency)
  where active = true and variant_id is not null;

create unique index store_product_prices_one_active_legacy_currency_idx
  on public.store_product_prices (product_id, currency)
  where active = true and variant_id is null;

create index if not exists store_product_prices_variant_active_idx
  on public.store_product_prices (variant_id, active)
  where variant_id is not null;

-- 6) Extend store_orders with variant_id + snapshots
alter table public.store_orders
  add column if not exists variant_id    uuid references public.store_product_variants (id) on delete set null,
  add column if not exists variant_title text check (variant_title is null or char_length(variant_title) <= 160),
  add column if not exists variant_sku   text check (variant_sku is null or char_length(variant_sku) <= 80);

create index if not exists store_orders_variant_idx
  on public.store_orders (variant_id)
  where variant_id is not null;

-- 7) Restock notification requests ("Avísame cuando vuelva" — stored only, no email yet)
create table public.store_restock_requests (
  id          uuid primary key default gen_random_uuid(),
  variant_id  uuid not null references public.store_product_variants (id) on delete cascade,
  email       text not null check (char_length(trim(email)) between 3 and 254),
  user_id     uuid references auth.users (id) on delete set null,
  livemode    boolean not null default false,
  notified_at timestamptz,
  created_at  timestamptz not null default now()
);

create unique index store_restock_requests_variant_email_idx
  on public.store_restock_requests (variant_id, lower(email));
create index store_restock_requests_variant_idx
  on public.store_restock_requests (variant_id, created_at desc);
create index store_restock_requests_user_idx
  on public.store_restock_requests (user_id)
  where user_id is not null;

-- 8) Backfill: one Default variant per existing store_products row + link existing prices
--    Reuse the parent product's existing stripe_product_id so we don't create duplicate
--    Stripe Products for single-variant products.
insert into public.store_product_variants (
  product_id,
  title,
  is_default,
  stock,
  track_inventory,
  allow_backorder,
  low_stock_threshold,
  active,
  position,
  stripe_product_id,
  livemode
)
select
  sp.id,
  'Default',
  true,
  coalesce(sp.stock, 0),
  (sp.type = 'physical' and sp.stock is not null),
  false,
  5,
  (sp.status <> 'archived'),
  0,
  sp.stripe_product_id,
  sp.livemode
from public.store_products sp
where not exists (
  select 1 from public.store_product_variants v where v.product_id = sp.id
);

-- Link existing product-level prices to each product's Default variant
update public.store_product_prices pr
set variant_id = v.id
from public.store_product_variants v
where v.product_id = pr.product_id
  and v.is_default = true
  and pr.variant_id is null;

comment on column public.store_products.stock is
  'DEPRECATED: migrated to store_product_variants.stock. Read-only fallback during transition.';

-- 9) Privileges & RLS
revoke insert, update, delete on public.store_product_options        from anon, authenticated;
revoke insert, update, delete on public.store_product_option_values  from anon, authenticated;
revoke insert, update, delete on public.store_product_variants       from anon, authenticated;
revoke insert, update, delete on public.store_product_variant_values from anon, authenticated;
revoke select, insert, update, delete on public.store_restock_requests from anon;
revoke insert, update, delete on public.store_restock_requests       from authenticated;

alter table public.store_product_options        enable row level security;
alter table public.store_product_option_values  enable row level security;
alter table public.store_product_variants       enable row level security;
alter table public.store_product_variant_values enable row level security;
alter table public.store_restock_requests       enable row level security;

create policy "store product options readable (anon)"
  on public.store_product_options for select to anon
  using (
    exists (
      select 1 from public.store_products p
      where p.id = product_id and p.status = 'active'
    )
  );

create policy "store product options readable (authenticated)"
  on public.store_product_options for select to authenticated
  using (
    exists (
      select 1 from public.store_products p
      where p.id = product_id and p.status = 'active'
    )
    or public.is_admin()
  );

create policy "store product option values readable (anon)"
  on public.store_product_option_values for select to anon
  using (
    exists (
      select 1
      from public.store_product_options o
      join public.store_products p on p.id = o.product_id
      where o.id = option_id and p.status = 'active'
    )
  );

create policy "store product option values readable (authenticated)"
  on public.store_product_option_values for select to authenticated
  using (
    exists (
      select 1
      from public.store_product_options o
      join public.store_products p on p.id = o.product_id
      where o.id = option_id and p.status = 'active'
    )
    or public.is_admin()
  );

create policy "store product variants readable (anon)"
  on public.store_product_variants for select to anon
  using (
    active = true
    and exists (
      select 1 from public.store_products p
      where p.id = product_id and p.status = 'active'
    )
  );

create policy "store product variants readable (authenticated)"
  on public.store_product_variants for select to authenticated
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

create policy "store product variant values readable (anon)"
  on public.store_product_variant_values for select to anon
  using (
    exists (
      select 1
      from public.store_product_variants v
      join public.store_products p on p.id = v.product_id
      where v.id = variant_id and v.active = true and p.status = 'active'
    )
  );

create policy "store product variant values readable (authenticated)"
  on public.store_product_variant_values for select to authenticated
  using (
    exists (
      select 1
      from public.store_product_variants v
      join public.store_products p on p.id = v.product_id
      where v.id = variant_id and v.active = true and p.status = 'active'
    )
    or public.is_admin()
  );

-- Restock requests: users can read their own (for data export), admins read all
create policy "restock requests readable (own or admin)"
  on public.store_restock_requests for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

-- 10) Atomic variant stock decrement (allows negative stock when allow_backorder = true)
-- Returns: 'decremented' | 'decremented_low_stock' | 'backordered' | 'untracked' | 'out_of_stock' | 'not_found'
create or replace function public.decrement_store_variant_stock(
  p_variant_id uuid,
  p_quantity   int default 1
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_stock      int;
  v_track      boolean;
  v_backorder  boolean;
  v_threshold  int;
  v_next_stock int;
begin
  if p_quantity is null or p_quantity < 1 then
    raise exception 'invalid quantity';
  end if;

  select v.stock, v.track_inventory, v.allow_backorder, v.low_stock_threshold
    into v_stock, v_track, v_backorder, v_threshold
  from public.store_product_variants v
  where v.id = p_variant_id
  for update;

  if not found then
    return 'not_found';
  end if;

  if not v_track then
    return 'untracked';
  end if;

  if v_stock < p_quantity and not v_backorder then
    return 'out_of_stock';
  end if;

  v_next_stock := v_stock - p_quantity;
  update public.store_product_variants
  set stock = v_next_stock
  where id = p_variant_id;

  if v_next_stock < 0 then
    return 'backordered';
  end if;

  if v_next_stock <= v_threshold then
    return 'decremented_low_stock';
  end if;

  return 'decremented';
end;
$$;

revoke all on function public.decrement_store_variant_stock(uuid, int) from public, anon, authenticated;
grant execute on function public.decrement_store_variant_stock(uuid, int) to service_role;
