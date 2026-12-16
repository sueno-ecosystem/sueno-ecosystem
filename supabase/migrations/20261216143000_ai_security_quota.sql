-- AI security: persistent DB-backed quota tracking + admin kill switch
-- Enforces per-minute, per-user daily, and global daily AI limits atomically
-- across Vercel serverless instances, plus an app_settings kill switch.

create table if not exists public.ai_usage_log (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  endpoint   text not null check (char_length(endpoint) between 1 and 40 and endpoint ~ '^[a-z0-9_-]+$'),
  created_at timestamptz not null default pg_catalog.now()
);

create index if not exists ai_usage_log_user_created_idx
  on public.ai_usage_log (user_id, created_at desc);

create index if not exists ai_usage_log_created_idx
  on public.ai_usage_log (created_at desc);

alter table public.ai_usage_log enable row level security;

-- Only owners can inspect AI usage logs; inserts go strictly through consume_ai_quota().
create policy "ai_usage_log_owner_select"
  on public.ai_usage_log
  for select
  to authenticated
  using ((select public.admin_role()) = 'owner');

insert into public.app_settings (key, value, is_public)
values ('ai_enabled', 'true'::jsonb, false)
on conflict (key) do nothing;

create or replace function public.consume_ai_quota(
  p_endpoint           text,
  p_per_minute_limit   integer default 10,
  p_daily_limit        integer default 100,
  p_global_daily_limit integer default 300
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid           uuid := auth.uid();
  v_ai_enabled    jsonb;
  v_minute_count  integer;
  v_daily_count   integer;
  v_global_count  integer;
  v_oldest_minute timestamptz;
  v_retry_secs    integer;
begin
  if v_uid is null or not public.can_edit() then
    raise exception 'Forbidden' using errcode = '42501';
  end if;

  if p_endpoint is null or p_endpoint !~ '^[a-z0-9_-]{1,40}$' then
    raise exception 'Invalid endpoint' using errcode = '22023';
  end if;

  if p_per_minute_limit < 1 or p_daily_limit < 1 or p_global_daily_limit < 1 then
    raise exception 'Invalid quota bounds' using errcode = '22023';
  end if;

  select s.value
    into v_ai_enabled
    from public.app_settings as s
   where s.key = 'ai_enabled';

  if v_ai_enabled = 'false'::jsonb then
    return jsonb_build_object(
      'allowed', false,
      'reason', 'kill_switch',
      'retry_after_seconds', 60,
      'remaining_daily', 0
    );
  end if;

  -- Serialize global + per-user quota checks atomically across serverless isolates.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('galene:ai_quota:global'));

  select count(*)::integer, min(l.created_at)
    into v_minute_count, v_oldest_minute
    from public.ai_usage_log as l
   where l.user_id = v_uid
     and l.created_at > pg_catalog.now() - interval '1 minute';

  select count(*)::integer
    into v_daily_count
    from public.ai_usage_log as l
   where l.user_id = v_uid
     and l.created_at > pg_catalog.now() - interval '24 hours';

  select count(*)::integer
    into v_global_count
    from public.ai_usage_log as l
   where l.created_at > pg_catalog.now() - interval '24 hours';

  if v_minute_count >= p_per_minute_limit then
    v_retry_secs := greatest(
      1,
      least(
        60,
        ceil(extract(epoch from (v_oldest_minute + interval '1 minute' - pg_catalog.now())))::integer
      )
    );
    return jsonb_build_object(
      'allowed', false,
      'reason', 'minute_limit',
      'retry_after_seconds', v_retry_secs,
      'remaining_daily', greatest(0, p_daily_limit - v_daily_count)
    );
  end if;

  if v_daily_count >= p_daily_limit then
    return jsonb_build_object(
      'allowed', false,
      'reason', 'daily_limit',
      'retry_after_seconds', 3600,
      'remaining_daily', 0
    );
  end if;

  if v_global_count >= p_global_daily_limit then
    return jsonb_build_object(
      'allowed', false,
      'reason', 'global_daily_limit',
      'retry_after_seconds', 3600,
      'remaining_daily', 0
    );
  end if;

  insert into public.ai_usage_log (user_id, endpoint)
  values (v_uid, p_endpoint);

  return jsonb_build_object(
    'allowed', true,
    'reason', 'ok',
    'retry_after_seconds', 0,
    'remaining_daily', greatest(0, p_daily_limit - v_daily_count - 1),
    'remaining_minute', greatest(0, p_per_minute_limit - v_minute_count - 1)
  );
end;
$$;

revoke all on function public.consume_ai_quota(text, integer, integer, integer) from public;
grant execute on function public.consume_ai_quota(text, integer, integer, integer) to authenticated;
