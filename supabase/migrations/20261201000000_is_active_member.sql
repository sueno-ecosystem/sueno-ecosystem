-- Active member check reused by paid video playback endpoint.
-- Active member = active/trialing subscription with current_period_end > now()
-- OR a claimed, non-refunded paid presale whose 3-month founding coverage has not expired.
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
        and coalesce(p.claimed_at, p.created_at) + interval '3 months' > now()
    )
  );
$$;

revoke all on function public.is_active_member() from public, anon;
grant execute on function public.is_active_member() to authenticated;
