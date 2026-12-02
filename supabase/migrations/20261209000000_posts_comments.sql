-- =============================================================================
-- 2B: Posts (Comunidad + Podcast episodes as posts) with medical review
-- 2C: Private member-only Comments, Reports, Bans, DB rate limit & kill switch
-- =============================================================================

-- 0) app_settings (global feature flags / kill switches)
create table public.app_settings (
  key        text primary key check (char_length(key) between 1 and 80 and key ~ '^[a-z0-9_]+$'),
  value      jsonb not null,
  is_public  boolean not null default false,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);

insert into public.app_settings (key, value, is_public)
values ('comments_enabled', 'true'::jsonb, true)
on conflict (key) do nothing;

create trigger app_settings_updated_at
  before update on public.app_settings
  for each row execute function public.set_updated_at();

create trigger app_settings_audit
  after insert or update or delete on public.app_settings
  for each row execute function public.audit_row();

revoke all on public.app_settings from anon;
alter table public.app_settings enable row level security;

create policy "authenticated read public app settings"
  on public.app_settings for select to authenticated
  using (is_public = true or public.is_admin());

create policy "owners insert app settings"
  on public.app_settings for insert to authenticated
  with check (public.admin_role() = 'owner');

create policy "owners update app settings"
  on public.app_settings for update to authenticated
  using (public.admin_role() = 'owner') with check (public.admin_role() = 'owner');

create policy "owners delete app settings"
  on public.app_settings for delete to authenticated
  using (public.admin_role() = 'owner');

-- 1) posts
create table public.posts (
  id                   uuid primary key default gen_random_uuid(),
  type                 text not null check (type in ('article', 'episode', 'video')),
  slug                 text not null unique
                       check (char_length(slug) between 1 and 120 and slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  title                text not null check (char_length(title) between 1 and 200),
  title_es             text check (title_es is null or char_length(title_es) <= 200),
  excerpt              text check (excerpt is null or char_length(excerpt) <= 600),
  excerpt_es           text check (excerpt_es is null or char_length(excerpt_es) <= 600),
  -- Structured JSON rich-text blocks (no raw HTML; rendered via React components)
  body                 jsonb not null default '[]'::jsonb,
  body_es              jsonb,
  cover_key            text check (cover_key is null or (char_length(cover_key) <= 300 and cover_key ~ '^posts/')),
  pillar               text references public.pillars (slug) on update cascade on delete set null,
  access               text not null default 'free' check (access in ('free', 'members')),
  status               text not null default 'draft' check (status in ('draft', 'scheduled', 'published', 'archived')),
  published_at         timestamptz,
  pinned_this_week     boolean not null default false,
  needs_medical_review boolean not null default false,
  reviewed_by          uuid references auth.users (id) on delete set null,
  reviewed_at          timestamptz,
  seo_title            text check (seo_title is null or char_length(seo_title) <= 160),
  seo_description      text check (seo_description is null or char_length(seo_description) <= 320),
  video_id             uuid references public.videos (id) on delete set null,
  -- Podcast episode fields (used when type = 'episode')
  episode_number       int check (episode_number is null or episode_number > 0),
  duration_seconds     int check (duration_seconds is null or duration_seconds > 0),
  media_key            text check (media_key is null or char_length(media_key) <= 300),
  youtube_url          text check (youtube_url is null or (char_length(youtube_url) <= 500 and youtube_url ~ '^https://')),
  apple_podcasts_url   text check (apple_podcasts_url is null or (char_length(apple_podcasts_url) <= 500 and apple_podcasts_url ~ '^https://')),
  spotify_url          text check (spotify_url is null or (char_length(spotify_url) <= 500 and spotify_url ~ '^https://')),
  created_by           uuid default auth.uid() references auth.users (id) on delete set null,
  updated_by           uuid references auth.users (id) on delete set null,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  constraint posts_published_needs_date check (
    status not in ('published', 'scheduled') or published_at is not null
  ),
  constraint posts_medical_ok check (
    status not in ('published', 'scheduled') or not needs_medical_review or reviewed_at is not null
  )
);

create index posts_status_published_idx on public.posts (status, published_at desc);
create index posts_pillar_idx           on public.posts (pillar, status);
create index posts_pinned_idx           on public.posts (pinned_this_week, published_at desc) where pinned_this_week = true;
create index posts_video_idx            on public.posts (video_id) where video_id is not null;
create index posts_reviewed_by_idx      on public.posts (reviewed_by) where reviewed_by is not null;

-- Medical review & published_at trigger (mirrors public.videos_before_write)
create or replace function public.posts_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_trusted boolean := (select auth.uid()) is null
                       or coalesce(public.admin_role(), '') in ('owner', 'reviewer');
begin
  if new.pillar = 'medications' then
    new.needs_medical_review := true;
  end if;

  if tg_op = 'INSERT' then
    if (new.reviewed_at is not null or new.reviewed_by is not null) and not v_trusted then
      raise exception 'Only owners or reviewers can approve medical content';
    end if;
  else
    if (new.reviewed_at is distinct from old.reviewed_at or new.reviewed_by is distinct from old.reviewed_by)
       and not v_trusted then
      raise exception 'Only owners or reviewers can approve medical content';
    end if;

    -- Editing reviewed content clears medical approval
    if old.reviewed_at is not null
       and new.reviewed_at is not distinct from old.reviewed_at
       and (new.title, new.title_es, new.excerpt, new.excerpt_es, new.body, new.body_es)
           is distinct from
           (old.title, old.title_es, old.excerpt, old.excerpt_es, old.body, old.body_es) then
      new.reviewed_at := null;
      new.reviewed_by := null;
      if new.needs_medical_review and new.status in ('published', 'scheduled') then
        new.status := 'draft';
      end if;
    end if;
  end if;

  if new.status = 'published' and (tg_op = 'INSERT' or old.status is distinct from 'published') then
    new.published_at := coalesce(new.published_at, now());
  end if;

  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.posts_before_write() from public, anon, authenticated;

create trigger posts_before_write
  before insert or update on public.posts
  for each row execute function public.posts_before_write();

create trigger posts_audit
  after insert or update or delete on public.posts
  for each row execute function public.audit_row();

create or replace function public.approve_post(p_post uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(public.admin_role(), '') not in ('owner', 'reviewer') then
    raise exception 'Not allowed';
  end if;
  update public.posts
  set reviewed_at = now(), reviewed_by = (select auth.uid())
  where id = p_post;
end;
$$;

revoke all on function public.approve_post(uuid) from public, anon;
grant execute on function public.approve_post(uuid) to authenticated;

-- Strict RLS on public.posts (members-only rows are never readable by anon/non-members)
alter table public.posts enable row level security;

create policy "published free posts readable (anon)"
  on public.posts for select to anon
  using (
    access = 'free'
    and (
      status = 'published'
      or (status = 'scheduled' and published_at is not null and published_at <= now())
    )
  );

create policy "posts readable (authenticated)"
  on public.posts for select to authenticated
  using (
    (
      (
        status = 'published'
        or (status = 'scheduled' and published_at is not null and published_at <= now())
      )
      and (access = 'free' or public.is_active_member())
    )
    or public.is_admin()
  );

create policy "editors insert posts"
  on public.posts for insert to authenticated
  with check (public.can_edit());

create policy "editors update posts"
  on public.posts for update to authenticated
  using (public.can_edit()) with check (public.can_edit());

-- Post delete is owner-only; editors archive via UPDATE
create policy "owners delete posts"
  on public.posts for delete to authenticated
  using (public.admin_role() = 'owner');

-- Public teaser feed function: returns metadata only (NEVER body / body_es) for all
-- published / due-scheduled posts so feeds can render "Solo miembros" teaser cards.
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
  duration_seconds int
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
    p.duration_seconds
  from public.posts p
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

-- 2) comment_bans (users blocked from commenting)
create table public.comment_bans (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  reason     text check (reason is null or char_length(reason) <= 300),
  banned_by  uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create trigger comment_bans_audit
  after insert or update or delete on public.comment_bans
  for each row execute function public.audit_row();

revoke all on public.comment_bans from anon;
alter table public.comment_bans enable row level security;

create policy "admins read comment bans"
  on public.comment_bans for select to authenticated
  using (public.is_admin());

create policy "editors insert comment bans"
  on public.comment_bans for insert to authenticated
  with check (public.can_edit());

create policy "editors delete comment bans"
  on public.comment_bans for delete to authenticated
  using (public.can_edit());

-- 3) comments (NO anon access; member reads go strictly through list_post_comments()
--    so user_id / email are never exposed to clients)
create table public.comments (
  id                uuid primary key default gen_random_uuid(),
  post_id           uuid not null references public.posts (id) on delete cascade,
  user_id           uuid not null default auth.uid() references auth.users (id) on delete cascade,
  parent_id         uuid references public.comments (id) on delete cascade,
  body              text not null
                    check ((status = 'removed' and body = '') or (char_length(trim(body)) between 1 and 1000)),
  is_official_reply boolean not null default false,
  status            text not null default 'visible' check (status in ('visible', 'hidden', 'removed')),
  moderated_by      uuid references auth.users (id) on delete set null,
  moderated_at      timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index comments_post_created_idx on public.comments (post_id, status, created_at desc);
create index comments_parent_idx       on public.comments (parent_id) where parent_id is not null;
create index comments_user_created_idx on public.comments (user_id, created_at desc);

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
      -- Enforce global comments_enabled kill switch (admins exempt)
      select coalesce((s.value)::boolean, true)
        into v_comments_enabled
      from public.app_settings s
      where s.key = 'comments_enabled';

      if coalesce(v_comments_enabled, true) = false then
        raise exception 'Comments are currently disabled';
      end if;

      -- Enforce target post is visible to this member
      select exists (
        select 1
        from public.posts p
        where p.id = new.post_id
          and (
            p.status = 'published'
            or (p.status = 'scheduled' and p.published_at is not null and p.published_at <= now())
          )
          and (p.access = 'free' or public.is_active_member())
      ) into v_post_visible;

      if not v_post_visible then
        raise exception 'Cannot comment on this post';
      end if;

      if exists (select 1 from public.comment_bans b where b.user_id = new.user_id) then
        raise exception 'User is blocked from commenting';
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

    -- Block links in regular member comments
    if not new.is_official_reply and new.body ~* '(https?://|www\.)' then
      raise exception 'Links are not allowed in comments';
    end if;

    -- Enforce 1-level threading on the same post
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
    -- UPDATE: enforce immutability of body/user_id/post_id/parent_id/is_official_reply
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

create trigger comments_before_write
  before insert or update on public.comments
  for each row execute function public.comments_before_write();

create trigger comments_audit
  after insert or update or delete on public.comments
  for each row execute function public.audit_row();

revoke all on public.comments from anon;
revoke delete on public.comments from authenticated;
alter table public.comments enable row level security;

-- Direct table SELECT is admin-only; members read via list_post_comments() (no user_id/email)
create policy "admins read comments"
  on public.comments for select to authenticated
  using (public.is_admin());

create policy "members and admins insert comments"
  on public.comments for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (
      public.can_edit()
      or (
        public.is_active_member()
        and is_official_reply = false
        and status = 'visible'
        and not exists (select 1 from public.comment_bans b where b.user_id = (select auth.uid()))
      )
    )
  );

create policy "editors moderate comments"
  on public.comments for update to authenticated
  using (public.can_edit()) with check (public.can_edit());

-- Privacy-safe paginated member comment reader (newest-first, cursor p_before, max 100)
-- NEVER returns user_id or email; exposes first name only.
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
  if v_uid is null or not (public.is_active_member() or public.is_admin()) then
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

-- Author self-delete: marks status = 'removed' and clears body
create or replace function public.delete_my_comment(p_comment_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_updated int;
begin
  if v_uid is null then
    raise exception 'unauthorized';
  end if;

  perform set_config('galene.allow_self_delete', '1', true);

  update public.comments
  set status = 'removed', body = ''
  where id = p_comment_id
    and user_id = v_uid
    and status <> 'removed';

  get diagnostics v_updated = row_count;
  return v_updated > 0;
end;
$$;

revoke all on function public.delete_my_comment(uuid) from public, anon;
grant execute on function public.delete_my_comment(uuid) to authenticated;

-- 4) comment_reports
create table public.comment_reports (
  id          uuid primary key default gen_random_uuid(),
  comment_id  uuid not null references public.comments (id) on delete cascade,
  reporter_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  reason      text not null check (char_length(trim(reason)) between 1 and 300),
  resolved_at timestamptz,
  resolved_by uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  unique (comment_id, reporter_id)
);

create index comment_reports_unresolved_idx
  on public.comment_reports (created_at desc)
  where resolved_at is null;

create trigger comment_reports_audit
  after insert or update or delete on public.comment_reports
  for each row execute function public.audit_row();

revoke all on public.comment_reports from anon;
alter table public.comment_reports enable row level security;

create policy "members report comments"
  on public.comment_reports for insert to authenticated
  with check (
    reporter_id = (select auth.uid())
    and public.is_active_member()
  );

create policy "admins read comment reports"
  on public.comment_reports for select to authenticated
  using (public.is_admin());

create policy "editors resolve comment reports"
  on public.comment_reports for update to authenticated
  using (public.can_edit()) with check (public.can_edit());
