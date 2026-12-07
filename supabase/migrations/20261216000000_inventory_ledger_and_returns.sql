-- Immutable inventory ledger (per-variant/SKU, QR-ready) and per-order return tracking.
-- Every sale, restock batch, physical return, and manual adjustment writes an append-only row.

create table if not exists public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references public.store_product_variants(id) on delete cascade,
  product_id uuid not null references public.store_products(id) on delete cascade,
  order_id uuid references public.store_orders(id) on delete set null,
  type text not null check (
    type in ('sale', 'return_restock', 'return_damaged', 'restock_batch', 'adjustment')
  ),
  quantity_delta integer not null,
  stock_after integer not null,
  reason text,
  sku text,
  actor_id uuid,
  livemode boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_inventory_movements_variant_created
  on public.inventory_movements (variant_id, created_at desc);

create index if not exists idx_inventory_movements_order
  on public.inventory_movements (order_id)
  where order_id is not null;

alter table public.inventory_movements enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'inventory_movements'
      and policyname = 'inventory_movements_admin_select'
  ) then
    create policy inventory_movements_admin_select
      on public.inventory_movements
      for select
      to authenticated
      using ((select public.is_admin()));
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'inventory_movements'
      and policyname = 'inventory_movements_admin_insert'
  ) then
    create policy inventory_movements_admin_insert
      on public.inventory_movements
      for insert
      to authenticated
      with check ((select public.can_edit()));
  end if;
end
$$;

-- Return tracking on store_orders (separate from Stripe refund status so damaged returns never inflate sellable stock)
alter table public.store_orders
  add column if not exists return_status text not null default 'none',
  add column if not exists return_reason text,
  add column if not exists returned_at timestamptz;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'store_orders_return_status_check'
  ) then
    alter table public.store_orders
      add constraint store_orders_return_status_check
      check (return_status in ('none', 'requested', 'received_restocked', 'received_damaged'));
  end if;
end
$$;
