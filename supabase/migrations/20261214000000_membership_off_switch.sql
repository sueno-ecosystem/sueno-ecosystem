-- =============================================================================
-- Phase 1: Membership OFF switch (app_settings.membership_enabled = false)
-- Keeps is_active_member() untouched for Phase 2; adds is_membership_enabled()
-- and can_participate() so all content is free while membership is OFF.
-- =============================================================================

-- 1) Seed app_settings.membership_enabled (default false, owner-only writes)
insert into public.app_settings (key, value, is_public)
values ('membership_enabled', 'false'::jsonb, true)
on conflict (key) do nothing;

-- 2) Public helper: is_membership_enabled() (defaults to false if missing)
create or replace function public.is_membership_enabled()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select (s.value)::boolean from public.app_settings s where s.key = 'membership_enabled'),
    false
  );
$$;

revoke all on function public.is_membership_enabled() from public;
grant execute on function public.is_membership_enabled() to anon, authenticated;

-- 3) Participation helper: can_participate()
--    Signed in + email confirmed + not banned + (membership off OR active member)
create or replace function public.can_participate()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select auth.uid()) is not null
    and exists (
      select 1
      from auth.users u
      where u.id = (select auth.uid())
        and u.email_confirmed_at is not null
    )
    and not exists (
      select 1
      from public.comment_bans b
      where b.user_id = (select auth.uid())
    )
    and (
      not public.is_membership_enabled()
      or public.is_active_member()
    );
$$;

revoke all on function public.can_participate() from public, anon;
grant execute on function public.can_participate() to authenticated;

-- 4) Posts SELECT RLS: treat members posts as free when membership_enabled = false
--    Helper calls wrapped in (select ...) for single per-query initPlan evaluation.
drop policy if exists "published free posts readable (anon)" on public.posts;
create policy "published free posts readable (anon)"
  on public.posts for select to anon
  using (
    (
      status = 'published'
      or (status = 'scheduled' and published_at is not null and published_at <= now())
    )
    and (access = 'free' or not (select public.is_membership_enabled()))
  );

drop policy if exists "posts readable (authenticated)" on public.posts;
create policy "posts readable (authenticated)"
  on public.posts for select to authenticated
  using (
    (
      (
        status = 'published'
        or (status = 'scheduled' and published_at is not null and published_at <= now())
      )
      and (
        access = 'free'
        or not (select public.is_membership_enabled())
        or (select public.is_active_member())
      )
    )
    or (select public.is_admin())
  );

-- 5) list_post_teasers: report access='free' while membership_enabled = false
drop function if exists public.list_post_teasers(text, text, boolean, int, int);

create or replace function public.list_post_teasers(
  p_pillar      text default null,
  p_type        text default null,
  p_pinned_only boolean default false,
  p_limit       int default 50,
  p_offset      int default 0
)
returns table (
  id               uuid,
  slug             text,
  type             text,
  title            text,
  title_es         text,
  excerpt          text,
  excerpt_es       text,
  cover_key        text,
  pillar           text,
  access           text,
  published_at     timestamptz,
  pinned_this_week boolean,
  video_id         uuid,
  episode_number   int,
  duration_seconds int,
  likes_count      int
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    p.id,
    p.slug,
    p.type,
    p.title,
    p.title_es,
    p.excerpt,
    p.excerpt_es,
    p.cover_key,
    p.pillar,
    case when public.is_membership_enabled() then p.access else 'free' end as access,
    p.published_at,
    p.pinned_this_week,
    p.video_id,
    p.episode_number,
    p.duration_seconds,
    coalesce(lc.likes_count, 0) as likes_count
  from public.posts p
  left join public.post_like_counts lc on lc.post_id = p.id
  where (
      p.status = 'published'
      or (p.status = 'scheduled' and p.published_at is not null and p.published_at <= now())
    )
    and (p_pillar is null or p.pillar = p_pillar)
    and (p_type is null or p.type = p_type)
    and (not coalesce(p_pinned_only, false) or p.pinned_this_week = true)
  order by p.pinned_this_week desc, p.published_at desc nulls last
  limit least(greatest(coalesce(p_limit, 50), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
$$;

revoke all on function public.list_post_teasers(text, text, boolean, int, int) from public;
grant execute on function public.list_post_teasers(text, text, boolean, int, int) to anon, authenticated;

-- 6) Comments: insert policy + trigger + list_post_comments() use can_participate()
create or replace function public.comments_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_parent_post      uuid;
  v_parent_parent    uuid;
  v_is_editor        boolean := coalesce(public.can_edit(), false);
  v_comments_enabled boolean;
  v_post_visible     boolean;
  v_recent_min       int;
  v_recent_day       int;
  v_self_delete      boolean := current_setting('galene.allow_self_delete', true) = '1';
begin
  if tg_op = 'INSERT' then
    if new.is_official_reply and not v_is_editor then
      raise exception 'Only admins can post official replies';
    end if;

    if not v_is_editor then
      select coalesce((s.value)::boolean, true)
        into v_comments_enabled
      from public.app_settings s
      where s.key = 'comments_enabled';

      if coalesce(v_comments_enabled, true) = false then
        raise exception 'Comments are currently disabled';
      end if;

      if not public.can_participate() then
        raise exception 'User is not allowed to comment';
      end if;

      select exists (
        select 1
        from public.posts p
        where p.id = new.post_id
          and (
            p.status = 'published'
            or (p.status = 'scheduled' and p.published_at is not null and p.published_at <= now())
          )
          and (
            p.access = 'free'
            or not public.is_membership_enabled()
            or public.is_active_member()
          )
      ) into v_post_visible;

      if not v_post_visible then
        raise exception 'Cannot comment on this post';
      end if;

      -- DB-level rate limit: max 5 per minute, 50 per day (admins exempt)
      select count(*) into v_recent_min
      from public.comments c
      where c.user_id = new.user_id and c.created_at > now() - interval '1 minute';
      if v_recent_min >= 5 then
        raise exception 'Rate limit exceeded: max 5 comments per minute';
      end if;

      select count(*) into v_recent_day
      from public.comments c
      where c.user_id = new.user_id and c.created_at > now() - interval '1 day';
      if v_recent_day >= 50 then
        raise exception 'Rate limit exceeded: max 50 comments per day';
      end if;
    end if;

    if not new.is_official_reply and new.body ~* '(https?://|www\.)' then
      raise exception 'Links are not allowed in comments';
    end if;

    if new.parent_id is not null then
      select c.post_id, c.parent_id
        into v_parent_post, v_parent_parent
      from public.comments c
      where c.id = new.parent_id;

      if not found or v_parent_post <> new.post_id then
        raise exception 'Invalid parent comment';
      end if;
      if v_parent_parent is not null then
        raise exception 'Replies are limited to one level';
      end if;
    end if;
  else
    if new.user_id is distinct from old.user_id
       or new.post_id is distinct from old.post_id
       or new.parent_id is distinct from old.parent_id
       or new.is_official_reply is distinct from old.is_official_reply then
      raise exception 'Comment ownership and target cannot be modified';
    end if;

    if v_self_delete then
      if new.status <> 'removed' or new.body <> '' then
        raise exception 'Self-delete can only remove comment and clear body';
      end if;
    else
      if new.body is distinct from old.body then
        raise exception 'Moderation can only change comment status, not body';
      end if;
      if new.status is distinct from old.status then
        new.moderated_by := (select auth.uid());
        new.moderated_at := now();
      end if;
    end if;
  end if;

  new.updated_at := now();
  return new;
end;
$$;
revoke all on function public.comments_before_write() from public, anon, authenticated;

drop policy if exists "members and admins insert comments" on public.comments;
create policy "members and admins insert comments"
  on public.comments for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (
      (select public.can_edit())
      or (
        (select public.can_participate())
        and is_official_reply = false
        and status = 'visible'
      )
    )
  );

create or replace function public.list_post_comments(
  p_post_id uuid,
  p_before  timestamptz default null,
  p_limit   int default 50
)
returns table (
  id                uuid,
  post_id           uuid,
  parent_id         uuid,
  body              text,
  is_official_reply boolean,
  is_mine           boolean,
  author_first_name text,
  created_at        timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null or not (public.can_participate() or public.is_admin()) then
    raise exception 'forbidden';
  end if;

  return query
  select
    c.id,
    c.post_id,
    c.parent_id,
    c.body,
    c.is_official_reply,
    (c.user_id = v_uid) as is_mine,
    case
      when c.is_official_reply then 'Galene'
      else coalesce(nullif(split_part(trim(pr.display_name), ' ', 1), ''), 'Miembro')
    end as author_first_name,
    c.created_at
  from public.comments c
  left join public.profiles pr on pr.id = c.user_id
  join public.posts p on p.id = c.post_id
  where c.post_id = p_post_id
    and c.status = 'visible'
    and (p_before is null or c.created_at < p_before)
    and (
      p.status = 'published'
      or (p.status = 'scheduled' and p.published_at is not null and p.published_at <= now())
      or public.is_admin()
    )
  order by c.created_at desc
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
end;
$$;
revoke all on function public.list_post_comments(uuid, timestamptz, int) from public, anon;
grant execute on function public.list_post_comments(uuid, timestamptz, int) to authenticated;

-- 7) Comment reports: use can_participate()
drop policy if exists "members report comments" on public.comment_reports;
create policy "members report comments"
  on public.comment_reports for insert to authenticated
  with check (
    reporter_id = (select auth.uid())
    and (select public.can_participate())
  );

-- 8) Post likes: trigger + insert policy use can_participate()
create or replace function public.post_likes_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_is_admin        boolean := coalesce(public.is_admin(), false);
  v_can_participate boolean := coalesce(public.can_participate(), false);
  v_post_visible    boolean;
  v_recent_min      int;
  v_recent_day      int;
begin
  if not v_is_admin and not v_can_participate then
    raise exception 'User is not allowed to like posts';
  end if;

  select exists (
    select 1
    from public.posts p
    where p.id = new.post_id
      and (
        p.status = 'published'
        or (p.status = 'scheduled' and p.published_at is not null and p.published_at <= now())
      )
      and (
        p.access = 'free'
        or not public.is_membership_enabled()
        or public.is_active_member()
        or v_is_admin
      )
  ) into v_post_visible;

  if not v_post_visible then
    raise exception 'Cannot like this post';
  end if;

  if not v_is_admin then
    select count(*) into v_recent_min
    from public.post_likes l
    where l.user_id = new.user_id and l.created_at > now() - interval '1 minute';
    if v_recent_min >= 30 then
      raise exception 'Rate limit exceeded: max 30 likes per minute';
    end if;

    select count(*) into v_recent_day
    from public.post_likes l
    where l.user_id = new.user_id and l.created_at > now() - interval '1 day';
    if v_recent_day >= 300 then
      raise exception 'Rate limit exceeded: max 300 likes per day';
    end if;
  end if;

  return new;
end;
$$;
revoke all on function public.post_likes_before_insert() from public, anon, authenticated;

drop policy if exists "active members insert own likes" on public.post_likes;
create policy "active members insert own likes"
  on public.post_likes for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and ((select public.can_participate()) or (select public.is_admin()))
  );
