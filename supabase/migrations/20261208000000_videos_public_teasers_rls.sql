-- Allow anon and authenticated users to read all published videos (both free and members)
-- so /aprende and /comunidad can render locked members videos as teasers (title, poster, duration).
-- Admins continue to read all statuses (draft, review, published, archived).
-- Actual members video files remain private in the `galene-members` R2 bucket (no public URL)
-- and are only playable via the signed-GET route gated by `public.is_active_member()`.

drop policy if exists "free published videos (public)" on public.videos;
drop policy if exists "videos readable" on public.videos;

create policy "published videos readable (anon)"
  on public.videos
  for select
  to anon
  using (status = 'published');

create policy "videos readable (authenticated)"
  on public.videos
  for select
  to authenticated
  using (status = 'published' or public.is_admin());
