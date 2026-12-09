-- Presale lookup & claim RPCs for authenticated users (/claim).
-- Uses SECURITY DEFINER with search_path = '' and strictly checks auth.uid() + verified JWT email.
-- Apple Hide My Email (@privaterelay.appleid.com) is intentionally excluded per product rules.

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
begin
  if v_uid is null or v_email = '' then
    return;
  end if;

  -- Check if user already claimed a presale first.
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
  v_session_id text;
begin
  if v_uid is null or v_email = '' then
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
