-- Add full storefront specifications, policies, and SEO fields to bundles
-- for parity with Galene Atelier (store_products) and La Selección (products).

alter table public.bundles
  add column if not exists characteristics jsonb not null default '[]'::jsonb,
  add column if not exists measurements text,
  add column if not exists care_instructions text,
  add column if not exists shipping_returns_policy text,
  add column if not exists why_we_made_it text,
  add column if not exists seo_title text,
  add column if not exists seo_description text,
  add column if not exists hero_image_alt text;
