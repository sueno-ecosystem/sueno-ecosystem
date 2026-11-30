-- Add access_until and disputed_at to presales, restrict updates to owners,
-- and update is_active_member() to require explicit access_until and exclude disputed presales.
alter table public.presales
  add column if not exists access_until timestamptz null,
  add column if not exists disputed_at timestamptz null;

create policy "owners update presales" on public.presales
  for update
  using (public.admin_role() = 'owner')
  with check (public.admin_role() = 'owner');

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
  );
$$;

revoke all on function public.is_active_member() from public, anon;
grant execute on function public.is_active_member() to authenticated;
