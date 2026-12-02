-- Extend public.is_active_member() to also grant active membership for paid
-- `store_orders` whose linked `store_products` row has type = 'access' and
-- created_at + access_months > now().
-- Refunded, disputed, or canceled orders never count.

create or replace function public.is_active_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null and (
    exists (
      select 1
      from public.subscriptions s
      where s.user_id = (select auth.uid())
        and s.status in ('active', 'trialing')
        and s.current_period_end > now()
    )
    or exists (
      select 1
      from public.presales p
      where p.claimed_by = (select auth.uid())
        and p.refunded_at is null
        and p.disputed_at is null
        and p.access_until is not null
        and p.access_until > now()
    )
    or exists (
      select 1
      from public.store_orders o
      join public.store_products sp on sp.id = o.product_id
      where o.user_id = (select auth.uid())
        and o.status = 'paid'
        and o.refunded_at is null
        and o.disputed_at is null
        and sp.type = 'access'
        and sp.access_months is not null
        and o.created_at + make_interval(months => sp.access_months) > now()
    )
  );
$$;

revoke all on function public.is_active_member() from public, anon;
grant execute on function public.is_active_member() to authenticated;
