-- =============================================================================
-- Testimonials (landing page horizontal marquee, managed in Admin -> Contenido)
-- =============================================================================

create table public.testimonials (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(trim(name)) between 1 and 80),
  quote_es    text not null check (char_length(trim(quote_es)) between 1 and 400),
  quote_en    text not null default '' check (char_length(quote_en) <= 400),
  context_es  text not null default '' check (char_length(context_es) <= 120),
  context_en  text not null default '' check (char_length(context_en) <= 120),
  tone        text not null default 'noche'
              check (tone in ('noche', 'bruma', 'alba', 'piedra', 'pizarra')),
  image_key   text check (image_key is null or char_length(image_key) <= 300),
  status      text not null default 'draft'
              check (status in ('draft', 'published', 'archived')),
  position    int not null default 0 check (position >= 0),
  updated_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index testimonials_status_pos_idx
  on public.testimonials (status, position, created_at asc);

create trigger testimonials_updated_at
  before update on public.testimonials
  for each row execute function public.set_updated_at();

create trigger testimonials_audit
  after insert or update or delete on public.testimonials
  for each row execute function public.audit_row();

alter table public.testimonials enable row level security;

create policy "published testimonials readable (anon)"
  on public.testimonials for select to anon
  using (status = 'published');

create policy "published testimonials readable (authenticated)"
  on public.testimonials for select to authenticated
  using (status = 'published' or public.is_admin());

create policy "editors insert testimonials"
  on public.testimonials for insert to authenticated
  with check (public.can_edit());

create policy "editors update testimonials"
  on public.testimonials for update to authenticated
  using (public.can_edit()) with check (public.can_edit());

create policy "owners delete testimonials"
  on public.testimonials for delete to authenticated
  using (coalesce(public.admin_role(), '') = 'owner');

-- Seed initial 5 published testimonials so the admin builder and landing page start populated
insert into public.testimonials (name, quote_es, quote_en, context_es, context_en, tone, status, position)
values
  (
    'Aura',
    'Dejé de pelear con el reloj a las 4am. Volver a la calma cambió mis mañanas.',
    'I stopped fighting the clock at 4am. Coming back to calm changed my mornings.',
    'Bogotá · 54 años',
    'Bogotá · 54',
    'noche',
    'published',
    0
  ),
  (
    'Claudia Clemencia',
    'Por primera vez sentí que alguien entendía el insomnio sin asustarme.',
    'For the first time I felt someone understood sleepless nights without scaring me.',
    'Medellín · 48 años',
    'Medellín · 48',
    'bruma',
    'published',
    1
  ),
  (
    'Natalia',
    'Escribir lo que cargo en la madrugada me devuelve el silencio en minutos.',
    'Writing down what I carry in the quiet hours brings silence back within minutes.',
    'Miami · 37 años',
    'Miami · 37',
    'alba',
    'published',
    2
  ),
  (
    'Mariana',
    'El antifaz de seda y el podcast ya son mi señal de que el día terminó.',
    'The silk mask and the podcast are now my quiet cue that the day is done.',
    'Cali · 42 años',
    'Cali · 42',
    'piedra',
    'published',
    3
  ),
  (
    'Elena',
    'Aquí no hay promesas milagrosas, solo compañía real para noches difíciles.',
    'No miracle promises here, just steady company through difficult nights.',
    'New York · 51 años',
    'New York · 51',
    'pizarra',
    'published',
    4
  );
