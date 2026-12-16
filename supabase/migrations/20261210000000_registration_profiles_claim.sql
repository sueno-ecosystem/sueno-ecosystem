-- Registration: profile metadata fields, privacy-safe handle_new_user() trigger,
-- and unified presale + store_orders claim RPCs requiring confirmed email.
-- No health or sleep data is ever stored in profiles.

-- 1) Extend public.profiles
alter table public.profiles
  add column if not exists locale text not null default 'es'
    check (locale in ('es', 'en')),
  add column if not exists country text
    check (country is null or country ~ '^[A-Z]{2}$'),
  add column if not exists marketing_opt_in boolean not null default false,
  add column if not exists onboarding_completed_at timestamptz;

-- Ensure own profile update policy enforces WITH CHECK as well
drop policy if exists "own profile update" on public.profiles;
create policy "own profile update" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- 2) Populate profile on first sign-in from provider metadata only (never email prefix)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_raw_name text;
  v_display_name text;
  v_locale text;
  v_country text;
begin
  v_raw_name := nullif(trim(coalesce(
    v_meta->>'full_name',
    v_meta->>'name',
    v_meta->>'given_name',
    v_meta->>'first_name',
    ''
  )), '');

  v_display_name := case
    when v_raw_name is not null then left(v_raw_name, 40)
    else null
  end;

  v_locale := lower(left(coalesce(v_meta->>'locale', 'es'), 2));
  if v_locale not in ('es', 'en') then
    v_locale := 'es';
  end if;

  v_country := upper(trim(coalesce(v_meta->>'country', '')));
  if v_country !~ '^[A-Z]{2}$' then
    v_country := null;
  end if;

  insert into public.profiles (id, display_name, locale, country, marketing_opt_in)
  values (new.id, v_display_name, v_locale, v_country, false)
  on conflict (id) do nothing;

  return new;
end;
$$;

-- 3) Index for unclaimed store_orders lookup by verified email
create index if not exists store_orders_unclaimed_email_idx
  on public.store_orders (lower(email))
  where user_id is null;

-- 4) Presale lookup & claim RPCs (require confirmed email; exclude Apple Hide-My-Email)
create or replace function public.get_my_claimable_presale()
returns table (
  stripe_session_id text,
  amount_cents int,
  created_at timestamptz,
  claimed_at timestamptz,
  claimed_by uuid
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_email text := lower(coalesce((select auth.jwt())->>'email', ''));
  v_confirmed boolean;
begin
  if v_uid is null or v_email = '' then
    return;
  end if;

  select exists (
    select 1
    from auth.users u
    where u.id = v_uid
      and u.email_confirmed_at is not null
  ) into v_confirmed;

  if not v_confirmed then
    return;
  end if;

  if exists (
    select 1
    from public.presales p
    where p.claimed_by = v_uid
      and p.refunded_at is null
      and p.disputed_at is null
  ) then
    return query
    select p.stripe_session_id, p.amount_cents, p.created_at, p.claimed_at, p.claimed_by
    from public.presales p
    where p.claimed_by = v_uid
      and p.refunded_at is null
      and p.disputed_at is null
    order by p.created_at desc
    limit 1;
    return;
  end if;

  if v_email like '%@privaterelay.appleid.com' then
    return;
  end if;

  return query
  select p.stripe_session_id, p.amount_cents, p.created_at, p.claimed_at, p.claimed_by
  from public.presales p
  where lower(p.email) = v_email
    and p.claimed_by is null
    and p.refunded_at is null
    and p.disputed_at is null
  order by p.created_at desc
  limit 1;
end;
$$;

revoke all on function public.get_my_claimable_presale() from public, anon;
grant execute on function public.get_my_claimable_presale() to authenticated;

create or replace function public.claim_my_presale()
returns table (
  stripe_session_id text,
  amount_cents int,
  created_at timestamptz,
  claimed_at timestamptz,
  claimed_by uuid
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_email text := lower(coalesce((select auth.jwt())->>'email', ''));
  v_confirmed boolean;
  v_session_id text;
begin
  if v_uid is null or v_email = '' then
    return;
  end if;

  select exists (
    select 1
    from auth.users u
    where u.id = v_uid
      and u.email_confirmed_at is not null
  ) into v_confirmed;

  if not v_confirmed then
    return;
  end if;

  if exists (
    select 1
    from public.presales p
    where p.claimed_by = v_uid
      and p.refunded_at is null
      and p.disputed_at is null
  ) then
    return query
    select p.stripe_session_id, p.amount_cents, p.created_at, p.claimed_at, p.claimed_by
    from public.presales p
    where p.claimed_by = v_uid
      and p.refunded_at is null
      and p.disputed_at is null
    order by p.created_at desc
    limit 1;
    return;
  end if;

  if v_email like '%@privaterelay.appleid.com' then
    return;
  end if;

  select p.stripe_session_id
  into v_session_id
  from public.presales p
  where lower(p.email) = v_email
    and p.claimed_by is null
    and p.refunded_at is null
    and p.disputed_at is null
  order by p.created_at desc
  limit 1
  for update skip locked;

  if v_session_id is null then
    return;
  end if;

  return query
  update public.presales p
  set claimed_by = v_uid,
      claimed_at = now()
  where p.stripe_session_id = v_session_id
    and p.claimed_by is null
  returning p.stripe_session_id, p.amount_cents, p.created_at, p.claimed_at, p.claimed_by;
end;
$$;

revoke all on function public.claim_my_presale() from public, anon;
grant execute on function public.claim_my_presale() to authenticated;

-- 5) Store orders lookup & claim RPCs (require confirmed email; exclude Apple Hide-My-Email)
create or replace function public.get_my_claimable_store_order()
returns table (
  order_id uuid,
  product_name text,
  product_type text,
  access_months int,
  amount bigint,
  currency text,
  created_at timestamptz,
  user_id uuid
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_email text := lower(coalesce((select auth.jwt())->>'email', ''));
  v_confirmed boolean;
begin
  if v_uid is null or v_email = '' or v_email like '%@privaterelay.appleid.com' then
    return;
  end if;

  select exists (
    select 1
    from auth.users u
    where u.id = v_uid
      and u.email_confirmed_at is not null
  ) into v_confirmed;

  if not v_confirmed then
    return;
  end if;

  return query
  select
    o.id,
    coalesce(sp.name, 'Pedido Galene'),
    coalesce(sp.type, 'access'),
    sp.access_months,
    o.amount,
    o.currency,
    o.created_at,
    o.user_id
  from public.store_orders o
  left join public.store_products sp on sp.id = o.product_id
  where lower(o.email) = v_email
    and o.user_id is null
    and o.status = 'paid'
    and o.refunded_at is null
    and o.disputed_at is null
  order by o.created_at desc
  limit 1;
end;
$$;

revoke all on function public.get_my_claimable_store_order() from public, anon;
grant execute on function public.get_my_claimable_store_order() to authenticated;

create or replace function public.claim_my_store_order()
returns table (
  order_id uuid,
  amount bigint,
  currency text,
  created_at timestamptz,
  user_id uuid
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_email text := lower(coalesce((select auth.jwt())->>'email', ''));
  v_confirmed boolean;
begin
  if v_uid is null or v_email = '' or v_email like '%@privaterelay.appleid.com' then
    return;
  end if;

  select exists (
    select 1
    from auth.users u
    where u.id = v_uid
      and u.email_confirmed_at is not null
  ) into v_confirmed;

  if not v_confirmed then
    return;
  end if;

  return query
  with target as (
    select o.id
    from public.store_orders o
    where lower(o.email) = v_email
      and o.user_id is null
      and o.status = 'paid'
      and o.refunded_at is null
      and o.disputed_at is null
    for update skip locked
  )
  update public.store_orders o
  set user_id = v_uid
  from target t
  where o.id = t.id
    and o.user_id is null
  returning o.id, o.amount, o.currency, o.created_at, o.user_id;
end;
$$;

revoke all on function public.claim_my_store_order() from public, anon;
grant execute on function public.claim_my_store_order() to authenticated;

-- 6) Fast boolean check for /auth/callback post-login routing (requires confirmed email)
create or replace function public.has_unclaimed_purchase()
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_email text := lower(coalesce((select auth.jwt())->>'email', ''));
  v_confirmed boolean;
begin
  if v_uid is null or v_email = '' or v_email like '%@privaterelay.appleid.com' then
    return false;
  end if;

  select exists (
    select 1
    from auth.users u
    where u.id = v_uid
      and u.email_confirmed_at is not null
  ) into v_confirmed;

  if not v_confirmed then
    return false;
  end if;

  return exists (
    select 1
    from public.presales p
    where lower(p.email) = v_email
      and p.claimed_by is null
      and p.refunded_at is null
      and p.disputed_at is null
  ) or exists (
    select 1
    from public.store_orders o
    where lower(o.email) = v_email
      and o.user_id is null
      and o.status = 'paid'
      and o.refunded_at is null
      and o.disputed_at is null
  );
end;
$$;

revoke all on function public.has_unclaimed_purchase() from public, anon;
grant execute on function public.has_unclaimed_purchase() to authenticated;
