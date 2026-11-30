-- Add access_until and disputed_at to presales,
-- provide owner-only SECURITY DEFINER RPC set_presale_access_until() with audit logging,
-- and update is_active_member() to require explicit access_until and exclude disputed presales.
alter table public.presales
  add column if not exists access_until timestamptz null,
  add column if not exists disputed_at timestamptz null;

create or replace function public.set_presale_access_until(
  p_session_ids text[],
  p_until timestamptz
)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_updated int := 0;
  v_row record;
begin
  if coalesce(public.admin_role(), '') <> 'owner' then
    raise exception 'Not allowed';
  end if;

  if p_until is not null and (p_until < now() or p_until > now() + interval '5 years') then
    raise exception 'Invalid access_until range';
  end if;

  if p_session_ids is null or array_length(p_session_ids, 1) is null then
    return 0;
  end if;

  for v_row in
    update public.presales
    set access_until = p_until
    where stripe_session_id = any(p_session_ids)
    returning stripe_session_id, access_until
  loop
    insert into public.audit_log (table_name, row_id, action, actor, new_data)
    values (
      'presales',
      v_row.stripe_session_id,
      'UPDATE_ACCESS_UNTIL',
      (select auth.uid()),
      jsonb_build_object('access_until', v_row.access_until)
    );
    v_updated := v_updated + 1;
  end loop;

  return v_updated;
end;
$$;

revoke all on function public.set_presale_access_until(text[], timestamptz) from public, anon;
grant execute on function public.set_presale_access_until(text[], timestamptz) to authenticated;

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
