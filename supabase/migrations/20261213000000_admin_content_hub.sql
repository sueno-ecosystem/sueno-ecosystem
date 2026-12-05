-- =============================================================================
-- Admin · Contenido (6 tabs): Series, Podcast Show (draft/published),
-- Site Content (draft/published), Owner-only deletes & server-only video delete
-- =============================================================================

-- 1) Extend audit_row() with key:locale (site_content), key (app_settings), series_id
create or replace function public.audit_row() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  r jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  rid text;
begin
  if r ? 'key' and r ? 'locale' then
    rid := (r->>'key') || ':' || (r->>'locale');
  else
    rid := coalesce(
      r->>'id',
      r->>'slug',
      r->>'key',
      r->>'series_id',
      r->>'user_id',
      r->>'partner_id',
      r->>'bundle_id',
      r->>'video_id'
    );
  end if;

  insert into public.audit_log (table_name, row_id, action, actor, old_data, new_data)
  values (
    tg_table_name,
    rid,
    tg_op,
    (select auth.uid()),
    case when tg_op <> 'INSERT' then to_jsonb(old) end,
    case when tg_op <> 'DELETE' then to_jsonb(new) end
  );
  return null;
end $$;
revoke execute on function public.audit_row() from public, anon, authenticated;

-- =============================================================================
-- 2) SERIES + SERIES_ITEMS (Biblioteca / Aprende)
-- =============================================================================
create table public.series (
  id             uuid primary key default gen_random_uuid(),
  slug           text not null unique
                 check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and char_length(slug) <= 80),
  title          text not null check (char_length(trim(title)) between 1 and 140),
  title_es       text check (title_es is null or char_length(trim(title_es)) between 1 and 140),
  description    text check (description is null or char_length(description) <= 2000),
  description_es text check (description_es is null or char_length(description_es) <= 2000),
  cover_key      text check (cover_key is null or char_length(cover_key) <= 300),
  pillar         text not null references public.pillars(slug) on update cascade,
  status         text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  position       int not null default 0 check (position >= 0),
  updated_by     uuid references auth.users(id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index series_status_pos_idx on public.series (status, position, created_at desc);
create index series_pillar_idx on public.series (pillar);

create trigger series_updated_at
  before update on public.series
  for each row execute function public.set_updated_at();
create trigger series_audit
  after insert or update or delete on public.series
  for each row execute function public.audit_row();

create table public.series_items (
  series_id  uuid not null references public.series(id) on delete cascade,
  video_id   uuid not null unique references public.videos(id) on delete cascade,
  position   int not null default 0 check (position >= 0),
  created_at timestamptz not null default now(),
  primary key (series_id, video_id)
);

create index series_items_order_idx on public.series_items (series_id, position, video_id);

create trigger series_items_audit
  after insert or update or delete on public.series_items
  for each row execute function public.audit_row();

alter table public.series enable row level security;
alter table public.series_items enable row level security;

create policy "published series readable (anon)"
  on public.series for select to anon
  using (status = 'published');
create policy "published series readable (authenticated)"
  on public.series for select to authenticated
  using (status = 'published' or public.is_admin());
create policy "editors insert series"
  on public.series for insert to authenticated
  with check (public.can_edit());
create policy "editors update series"
  on public.series for update to authenticated
  using (public.can_edit()) with check (public.can_edit());
create policy "owners delete series"
  on public.series for delete to authenticated
  using (coalesce(public.admin_role(), '') = 'owner');

create policy "published series items readable (anon)"
  on public.series_items for select to anon
  using (
    exists (select 1 from public.series s where s.id = series_id and s.status = 'published')
  );
create policy "published series items readable (authenticated)"
  on public.series_items for select to authenticated
  using (
    exists (select 1 from public.series s where s.id = series_id and s.status = 'published')
    or public.is_admin()
  );
create policy "editors manage series items"
  on public.series_items for all to authenticated
  using (public.can_edit()) with check (public.can_edit());

-- =============================================================================
-- 3) PODCAST_SHOW (single-row config with real draft / published separation)
-- =============================================================================
create table public.podcast_show (
  id                      smallint primary key default 1 check (id = 1),
  draft_value             jsonb not null
                          default '{"name":"[Nombre del podcast]","language":"es"}'::jsonb
                          check (jsonb_typeof(draft_value) = 'object' and pg_column_size(draft_value) <= 32768),
  published_value         jsonb
                          check (published_value is null or (jsonb_typeof(published_value) = 'object' and pg_column_size(published_value) <= 32768)),
  has_unpublished_changes boolean generated always as (
                            published_value is null or draft_value is distinct from published_value
                          ) stored,
  updated_by              uuid references auth.users(id) on delete set null,
  published_by            uuid references auth.users(id) on delete set null,
  published_at            timestamptz,
  updated_at              timestamptz not null default now()
);

create or replace function public.podcast_show_before_write() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_name text := trim(coalesce(new.draft_value->>'name', ''));
  v_lang text := coalesce(new.draft_value->>'language', 'es');
  url_key text;
  url_val text;
begin
  if char_length(v_name) < 1 or char_length(v_name) > 140 then
    raise exception 'podcast_show name must be between 1 and 140 characters';
  end if;
  if v_lang not in ('es', 'en', 'es-en') then
    raise exception 'Invalid podcast_show language';
  end if;

  foreach url_key in array array['youtube_url', 'apple_url', 'spotify_url', 'instagram_url'] loop
    url_val := nullif(trim(coalesce(new.draft_value->>url_key, '')), '');
    if url_val is not null and (url_val !~ '^https?://' or char_length(url_val) > 500) then
      raise exception 'Invalid URL in %', url_key;
    end if;
  end loop;

  -- Direct table writes from authenticated users cannot alter published_* columns;
  -- use publish_podcast_show() RPC instead.
  if (select auth.uid()) is not null
     and current_setting('galene.allow_publish_write', true) is distinct from 'on' then
    if tg_op = 'INSERT' and (new.published_value is not null or new.published_at is not null or new.published_by is not null) then
      raise exception 'Use publish_podcast_show() to publish';
    elsif tg_op = 'UPDATE' and (
      new.published_value is distinct from old.published_value
      or new.published_at is distinct from old.published_at
      or new.published_by is distinct from old.published_by
    ) then
      raise exception 'Use publish_podcast_show() to publish';
    end if;
  end if;

  if (select auth.uid()) is not null then
    new.updated_by := (select auth.uid());
  end if;
  new.updated_at := now();
  return new;
end $$;
revoke execute on function public.podcast_show_before_write() from public, anon, authenticated;

create trigger podcast_show_before_write
  before insert or update on public.podcast_show
  for each row execute function public.podcast_show_before_write();
create trigger podcast_show_audit
  after insert or update or delete on public.podcast_show
  for each row execute function public.audit_row();

insert into public.podcast_show (id, draft_value, published_value)
values (1, '{"name":"[Nombre del podcast]","language":"es"}'::jsonb, null)
on conflict (id) do nothing;

-- Revoke direct anon access; only admins can SELECT the raw table (drafts).
revoke all on public.podcast_show from anon;
revoke delete on public.podcast_show from authenticated;
alter table public.podcast_show enable row level security;

create policy "admins read podcast show"
  on public.podcast_show for select to authenticated
  using (public.is_admin());
create policy "editors update podcast show draft"
  on public.podcast_show for update to authenticated
  using (public.can_edit()) with check (public.can_edit());

-- Public read RPC: returns ONLY published_value (0 rows while unpublished)
create or replace function public.get_podcast_show()
returns table (value jsonb, published_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.published_value as value, p.published_at
  from public.podcast_show p
  where p.id = 1 and p.published_value is not null;
$$;
revoke all on function public.get_podcast_show() from public;
grant execute on function public.get_podcast_show() to anon, authenticated;

-- Publish / discard draft RPCs (editor or owner)
create or replace function public.publish_podcast_show()
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_edit() then
    raise exception 'Not allowed';
  end if;
  perform set_config('galene.allow_publish_write', 'on', true);
  update public.podcast_show
  set published_value = draft_value,
      published_by    = (select auth.uid()),
      published_at    = now(),
      updated_by      = (select auth.uid())
  where id = 1;
end $$;
revoke all on function public.publish_podcast_show() from public, anon;
grant execute on function public.publish_podcast_show() to authenticated;

create or replace function public.discard_podcast_show_draft()
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_edit() then
    raise exception 'Not allowed';
  end if;
  update public.podcast_show
  set draft_value = coalesce(published_value, '{"name":"[Nombre del podcast]","language":"es"}'::jsonb),
      updated_by  = (select auth.uid())
  where id = 1;
end $$;
revoke all on function public.discard_podcast_show_draft() from public, anon;
grant execute on function public.discard_podcast_show_draft() to authenticated;

-- =============================================================================
-- 4) SITE_CONTENT (Páginas del sitio: real draft / published separation)
-- =============================================================================
create table public.site_content (
  key                     text not null
                          check (key ~ '^[a-z0-9_.-]+$' and char_length(key) between 1 and 80),
  locale                  text not null check (locale in ('es', 'en')),
  draft_value             jsonb not null default '{}'::jsonb
                          check (jsonb_typeof(draft_value) = 'object' and pg_column_size(draft_value) <= 65536),
  published_value         jsonb
                          check (published_value is null or (jsonb_typeof(published_value) = 'object' and pg_column_size(published_value) <= 65536)),
  has_unpublished_changes boolean generated always as (
                            published_value is null or draft_value is distinct from published_value
                          ) stored,
  is_legal                boolean generated always as (key like 'legal.%') stored,
  updated_by              uuid references auth.users(id) on delete set null,
  published_by            uuid references auth.users(id) on delete set null,
  published_at            timestamptz,
  updated_at              timestamptz not null default now(),
  primary key (key, locale)
);

create index site_content_locale_key_idx on public.site_content (locale, key);

create or replace function public.site_content_before_write() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Legal keys (legal.*) are strictly owner-only
  if (new.key like 'legal.%')
     and (select auth.uid()) is not null
     and coalesce(public.admin_role(), '') <> 'owner' then
    raise exception 'Only owners can edit or publish legal content';
  end if;

  -- Direct table writes from authenticated users can only modify draft_value;
  -- publishing must go through publish_site_content().
  if (select auth.uid()) is not null
     and current_setting('galene.allow_publish_write', true) is distinct from 'on' then
    if tg_op = 'INSERT' and (new.published_value is not null or new.published_at is not null or new.published_by is not null) then
      raise exception 'Use publish_site_content() to publish';
    elsif tg_op = 'UPDATE' and (
      new.published_value is distinct from old.published_value
      or new.published_at is distinct from old.published_at
      or new.published_by is distinct from old.published_by
    ) then
      raise exception 'Use publish_site_content() to publish';
    end if;
  end if;

  if (select auth.uid()) is not null then
    new.updated_by := (select auth.uid());
  end if;
  new.updated_at := now();
  return new;
end $$;
revoke execute on function public.site_content_before_write() from public, anon, authenticated;

create trigger site_content_before_write
  before insert or update on public.site_content
  for each row execute function public.site_content_before_write();
create trigger site_content_audit
  after insert or update or delete on public.site_content
  for each row execute function public.audit_row();

-- Revoke direct SELECT for anon and non-admins; only admins read raw rows (drafts).
revoke all on public.site_content from anon;
alter table public.site_content enable row level security;

create policy "admins read site content"
  on public.site_content for select to authenticated
  using (public.is_admin());
create policy "editors insert non-legal site content drafts"
  on public.site_content for insert to authenticated
  with check (
    (not (key like 'legal.%') and public.can_edit())
    or coalesce(public.admin_role(), '') = 'owner'
  );
create policy "editors update non-legal site content drafts"
  on public.site_content for update to authenticated
  using (
    (not is_legal and public.can_edit())
    or coalesce(public.admin_role(), '') = 'owner'
  )
  with check (
    (not (key like 'legal.%') and public.can_edit())
    or coalesce(public.admin_role(), '') = 'owner'
  );
create policy "owners delete site content"
  on public.site_content for delete to authenticated
  using (coalesce(public.admin_role(), '') = 'owner');

-- Public read RPC: returns ONLY published_value for requested keys + locale
create or replace function public.get_site_content(
  p_keys text[],
  p_locale text default 'es'
)
returns table (key text, locale text, value jsonb, published_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select sc.key, sc.locale, sc.published_value as value, sc.published_at
  from public.site_content sc
  where sc.locale = p_locale
    and sc.key = any(p_keys)
    and sc.published_value is not null;
$$;
revoke all on function public.get_site_content(text[], text) from public;
grant execute on function public.get_site_content(text[], text) to anon, authenticated;

-- Publish / discard draft RPCs (owner-only for legal.*, editor/owner for others)
create or replace function public.publish_site_content(
  p_key text,
  p_locale text
)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_key like 'legal.%' then
    if coalesce(public.admin_role(), '') <> 'owner' then
      raise exception 'Only owners can publish legal content';
    end if;
  else
    if not public.can_edit() then
      raise exception 'Not allowed';
    end if;
  end if;

  perform set_config('galene.allow_publish_write', 'on', true);
  update public.site_content
  set published_value = draft_value,
      published_by    = (select auth.uid()),
      published_at    = now(),
      updated_by      = (select auth.uid())
  where key = p_key and locale = p_locale;
end $$;
revoke all on function public.publish_site_content(text, text) from public, anon;
grant execute on function public.publish_site_content(text, text) to authenticated;

create or replace function public.discard_site_content_draft(
  p_key text,
  p_locale text
)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_key like 'legal.%' then
    if coalesce(public.admin_role(), '') <> 'owner' then
      raise exception 'Only owners can edit legal content';
    end if;
  else
    if not public.can_edit() then
      raise exception 'Not allowed';
    end if;
  end if;

  update public.site_content
  set draft_value = coalesce(published_value, '{}'::jsonb),
      updated_by  = (select auth.uid())
  where key = p_key and locale = p_locale;
end $$;
revoke all on function public.discard_site_content_draft(text, text) from public, anon;
grant execute on function public.discard_site_content_draft(text, text) to authenticated;

-- =============================================================================
-- 5) OWNER-ONLY DELETES & SERVER-ONLY VIDEO DELETE
-- =============================================================================
-- Videos: editors can insert/update; NO client DELETE policy (deletes go ONLY
-- through owner-verified server route DELETE /api/videos/[id] which cleans up R2).
drop policy if exists "editors manage videos" on public.videos;
drop policy if exists "owners delete videos" on public.videos;
revoke delete on public.videos from anon, authenticated;
create policy "editors insert videos"
  on public.videos for insert to authenticated
  with check (public.can_edit());
create policy "editors update videos"
  on public.videos for update to authenticated
  using (public.can_edit()) with check (public.can_edit());

-- Pillars: editors can insert/update; only owners can delete
drop policy if exists "editors manage pillars" on public.pillars;
create policy "editors insert pillars"
  on public.pillars for insert to authenticated
  with check (public.can_edit());
create policy "editors update pillars"
  on public.pillars for update to authenticated
  using (public.can_edit()) with check (public.can_edit());
create policy "owners delete pillars"
  on public.pillars for delete to authenticated
  using (coalesce(public.admin_role(), '') = 'owner');

-- Trigger tags: editors can insert/update; only owners can delete
drop policy if exists "editors manage tags" on public.trigger_tags;
create policy "editors insert tags"
  on public.trigger_tags for insert to authenticated
  with check (public.can_edit());
create policy "editors update tags"
  on public.trigger_tags for update to authenticated
  using (public.can_edit()) with check (public.can_edit());
create policy "owners delete tags"
  on public.trigger_tags for delete to authenticated
  using (coalesce(public.admin_role(), '') = 'owner');

-- Posts: ensure delete is owner-only
drop policy if exists "editors delete posts" on public.posts;
drop policy if exists "owners delete posts" on public.posts;
create policy "owners delete posts"
  on public.posts for delete to authenticated
  using (coalesce(public.admin_role(), '') = 'owner');
