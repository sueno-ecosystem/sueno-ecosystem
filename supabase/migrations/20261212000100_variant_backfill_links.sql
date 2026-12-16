-- Idempotent follow-up to 20261212000000_store_product_variants.sql:
-- 1) Link backfilled Default variants to their parent store_products.stripe_product_id
--    when stripe_product_id is still null.
-- 2) Attach any remaining orphan store_product_prices (variant_id is null)
--    to the product's Default variant.

-- 1) Link Default variants to existing parent Stripe Product where null
update public.store_product_variants v
set stripe_product_id = sp.stripe_product_id
from public.store_products sp
where v.product_id = sp.id
  and v.is_default = true
  and v.stripe_product_id is null
  and sp.stripe_product_id is not null
  and not exists (
    select 1
    from public.store_product_variants other
    where other.stripe_product_id = sp.stripe_product_id
  );

-- 2) Attach orphan prices (variant_id is null) to the product's Default variant
update public.store_product_prices pr
set variant_id = v.id
from public.store_product_variants v
where v.product_id = pr.product_id
  and v.is_default = true
  and pr.variant_id is null
  and (
    pr.active = false
    or not exists (
      select 1
      from public.store_product_prices existing
      where existing.variant_id = v.id
        and existing.currency = pr.currency
        and existing.active = true
    )
  );
