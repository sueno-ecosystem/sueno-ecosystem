-- =============================================================================
-- Post Likes: separate post_like_counts table (avoids firing posts_audit or
-- bumping posts.updated_at on every like), private member-only post_likes,
-- same visibility rules as comments, DB rate limit (30/min, 300/day).
-- =============================================================================

-- 1) post_like_counts (maintained exclusively by post_likes triggers)
create table public.post_like_counts (
  post_id     uuid primary key references public.posts (id) on delete cascade,
  likes_count int not null default 0 check (likes_count >= 0)
);

revoke insert, update, delete on public.post_like_counts from anon, authenticated;
alter table public.post_like_counts enable row level security;

create policy "like counts readable for visible posts"
  on public.post_like_counts for select to anon, authenticated
  using (
    exists (
      select 1
      from public.posts p
      where p.id = post_like_counts.post_id
        and (
          p.status = 'published'
          or (p.status = 'scheduled' and p.published_at is not null and p.published_at <= now())
          or public.is_admin()
        )
    )
  );

-- 2) post_likes (own-rows-only RLS; never exposes who liked to other members)
create table public.post_likes (
  post_id    uuid not null references public.posts (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create index post_likes_user_created_idx on public.post_likes (user_id, created_at desc);

-- 3) Visibility + DB rate limit trigger (BEFORE INSERT)
create or replace function public.post_likes_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_is_admin     boolean := coalesce(public.is_admin(), false);
  v_is_member    boolean := coalesce(public.is_active_member(), false);
  v_post_visible boolean;
  v_recent_min   int;
  v_recent_day   int;
begin
  if not v_is_admin and not v_is_member then
    raise exception 'Only active members can like posts';
  end if;

  select exists (
    select 1
    from public.posts p
    where p.id = new.post_id
      and (
        p.status = 'published'
        or (p.status = 'scheduled' and p.published_at is not null and p.published_at <= now())
      )
      and (p.access = 'free' or v_is_member or v_is_admin)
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

create trigger post_likes_before_insert
  before insert on public.post_likes
  for each row execute function public.post_likes_before_insert();

-- 4) Maintain post_like_counts atomically (AFTER INSERT OR DELETE)
create or replace function public.post_likes_sync_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.post_like_counts (post_id, likes_count)
    values (new.post_id, 1)
    on conflict (post_id) do update
      set likes_count = public.post_like_counts.likes_count + 1;
    return new;
  elsif tg_op = 'DELETE' then
    update public.post_like_counts
    set likes_count = greatest(0, likes_count - 1)
    where post_id = old.post_id;
    return old;
  end if;
  return null;
end;
$$;

revoke all on function public.post_likes_sync_count() from public, anon, authenticated;

create trigger post_likes_sync_count
  after insert or delete on public.post_likes
  for each row execute function public.post_likes_sync_count();

-- 5) RLS & Privileges on post_likes
revoke all on public.post_likes from anon;
revoke update on public.post_likes from authenticated;
alter table public.post_likes enable row level security;

create policy "own likes readable"
  on public.post_likes for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "active members insert own likes"
  on public.post_likes for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and (public.is_active_member() or public.is_admin())
  );

create policy "users delete own likes"
  on public.post_likes for delete to authenticated
  using ((select auth.uid()) = user_id);

-- 6) Extend list_post_teasers to join post_like_counts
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
    p.access,
    p.published_at,
    p.pinned_this_week,
    p.video_id,
    p.episode_number,
    p.duration_seconds,
    coalesce(c.likes_count, 0) as likes_count
  from public.posts p
  left join public.post_like_counts c on c.post_id = p.id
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
