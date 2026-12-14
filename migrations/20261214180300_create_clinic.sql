-- create clinic: a medical group's packages (public), the requests patients send
-- with their passport attached, the group's agenda (a demo of the Farmaos
-- integration) and the post-op summaries the team writes for the patient.
--
-- Staff are the users listed in clinic_staff. A user is added there by an
-- operator (aws amplifygen3 db query), never by the app: see README.

create table public.clinic_staff (
  user_id      text primary key references auth."user"(id) on delete cascade,
  display_name text not null default '' check (length(display_name) <= 120),
  created_at   timestamptz not null default now()
);

alter table public.clinic_staff enable row level security;
-- A user can see only their own staff row, which is how policies below check membership.
create policy "clinic_staff_select_self" on public.clinic_staff for select
  to authenticated using (user_id = (select auth.uid()));
grant select on public.clinic_staff to authenticated;

-- Medical tourism packages. Public catalog data: anyone may read active rows.
create table public.packages (
  id          bigint generated always as identity primary key,
  slug        text not null unique check (slug ~ '^[a-z0-9-]{3,60}$'),
  specialty   text not null check (length(specialty) <= 60),
  title_en    text not null check (length(title_en) <= 200),
  title_es    text not null check (length(title_es) <= 200),
  summary_en  text not null default '' check (length(summary_en) <= 1000),
  summary_es  text not null default '' check (length(summary_es) <= 1000),
  includes_en text[] not null default '{}',
  includes_es text[] not null default '{}',
  nights      int not null default 0 check (nights between 0 and 60),
  price_usd   numeric(10, 2) not null check (price_usd >= 0),
  -- Demo rows carry fictional prices and must be shown as such.
  is_demo     boolean not null default true,
  active      boolean not null default true,
  sort        int not null default 0
);

alter table public.packages enable row level security;
create policy "packages_read_active" on public.packages for select
  to anon, authenticated using (active);
grant select on public.packages to anon, authenticated;

insert into public.packages (slug, specialty, title_en, title_es, summary_en, summary_es, includes_en, includes_es, nights, price_usd, sort) values
  ('rhinoplasty-all-inclusive', 'plastic_surgery',
   'Rhinoplasty, all inclusive', 'Rinoplastia todo incluido',
   'Functional or aesthetic nose surgery with pre-op assessment and a guided recovery stay.',
   'Cirugía de nariz funcional o estética, con valoración preoperatoria y estancia de recuperación acompañada.',
   array['Surgeon and anesthesiologist', 'Operating room and 1 night in hospital', '6 nights in a partner hotel', 'Airport and clinic transport', 'Pre-op labs and follow-up visits', 'Bilingual patient coordinator'],
   array['Cirujano y anestesiólogo', 'Quirófano y 1 noche de hospital', '6 noches en hotel asociado', 'Traslados aeropuerto y clínica', 'Laboratorios preoperatorios y consultas de seguimiento', 'Coordinador bilingüe del paciente'],
   7, 4800, 1),
  ('breast-reconstruction', 'plastic_surgery',
   'Breast reconstruction', 'Reconstrucción mamaria',
   'Reconstructive surgery planned with your oncology records, with a longer supervised recovery.',
   'Cirugía reconstructiva planeada con tu historial oncológico, con una recuperación supervisada más larga.',
   array['Reconstructive surgeon and anesthesiologist', 'Operating room and 2 nights in hospital', '10 nights in a partner hotel', 'All local transport', 'Compression garments and follow-up visits', 'Bilingual patient coordinator'],
   array['Cirujano reconstructivo y anestesiólogo', 'Quirófano y 2 noches de hospital', '10 noches en hotel asociado', 'Todos los traslados locales', 'Prendas de compresión y consultas de seguimiento', 'Coordinador bilingüe del paciente'],
   12, 9500, 2),
  ('abdominoplasty', 'plastic_surgery',
   'Abdominoplasty', 'Abdominoplastia',
   'Tummy tuck with pre-op clearance, hospital stay and a recovery plan in your language.',
   'Abdominoplastia con valoración preoperatoria, estancia hospitalaria y plan de recuperación en tu idioma.',
   array['Surgeon and anesthesiologist', 'Operating room and 1 night in hospital', '8 nights in a partner hotel', 'Airport and clinic transport', 'Drain care and follow-up visits', 'Bilingual patient coordinator'],
   array['Cirujano y anestesiólogo', 'Quirófano y 1 noche de hospital', '8 noches en hotel asociado', 'Traslados aeropuerto y clínica', 'Cuidado de drenajes y consultas de seguimiento', 'Coordinador bilingüe del paciente'],
   9, 6200, 3),
  ('knee-arthroscopy', 'orthopedics',
   'Knee arthroscopy', 'Artroscopia de rodilla',
   'Minimally invasive knee procedure with physiotherapy sessions before you fly home.',
   'Procedimiento de rodilla de mínima invasión con sesiones de fisioterapia antes de volver a casa.',
   array['Orthopedic surgeon and anesthesiologist', 'Day-surgery operating room', '5 nights in a partner hotel', 'Airport and clinic transport', '3 physiotherapy sessions', 'Bilingual patient coordinator'],
   array['Cirujano ortopedista y anestesiólogo', 'Quirófano de cirugía ambulatoria', '5 noches en hotel asociado', 'Traslados aeropuerto y clínica', '3 sesiones de fisioterapia', 'Coordinador bilingüe del paciente'],
   5, 3900, 4),
  ('dental-implants', 'dentistry',
   'Dental implants (2 implants)', 'Implantes dentales (2 implantes)',
   'Two implants with crowns over two visits, imaging included.',
   'Dos implantes con coronas en dos visitas, imagenología incluida.',
   array['Implant dentist', 'Panoramic and 3D imaging', '4 nights in a partner hotel', 'Airport and clinic transport', 'Temporary and final crowns', 'Bilingual patient coordinator'],
   array['Dentista implantólogo', 'Radiografía panorámica y 3D', '4 noches en hotel asociado', 'Traslados aeropuerto y clínica', 'Coronas provisionales y definitivas', 'Coordinador bilingüe del paciente'],
   4, 2600, 5);

-- A patient's request for a package, with the passport they published attached.
create table public.package_requests (
  id                bigint generated always as identity primary key,
  owner_id          text not null default auth.uid() references auth."user"(id) on delete cascade,
  package_id        bigint not null references public.packages (id),
  preferred_start   date,
  travelers         int not null default 1 check (travelers between 1 and 6),
  message           text not null default '' check (length(message) <= 2000),
  patient_language  text not null default 'en' check (patient_language in ('en', 'es')),
  passport_snapshot jsonb not null default '{}' check (pg_column_size(passport_snapshot) <= 200000),
  status            text not null default 'new'
                    check (status in ('new', 'reviewing', 'scheduled', 'completed', 'cancelled')),
  created_at        timestamptz not null default now()
);

create index package_requests_owner_idx on public.package_requests (owner_id, created_at desc);
create index package_requests_status_idx on public.package_requests (status, created_at desc);

alter table public.package_requests enable row level security;
create policy "package_requests_select_own_or_staff" on public.package_requests for select
  to authenticated using (
    owner_id = (select auth.uid())
    or exists (select 1 from public.clinic_staff s where s.user_id = (select auth.uid()))
  );
create policy "package_requests_insert_own" on public.package_requests for insert
  to authenticated with check (owner_id = (select auth.uid()) and status = 'new');
-- The patient may only cancel their own request; staff may move any request along.
create policy "package_requests_patient_cancel" on public.package_requests for update
  to authenticated using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()) and status = 'cancelled');
create policy "package_requests_staff_update" on public.package_requests for update
  to authenticated using (exists (select 1 from public.clinic_staff s where s.user_id = (select auth.uid())))
  with check (exists (select 1 from public.clinic_staff s where s.user_id = (select auth.uid())));
grant select on public.package_requests to authenticated;
grant insert (package_id, preferred_start, travelers, message, patient_language, passport_snapshot)
  on public.package_requests to authenticated;
grant update (status) on public.package_requests to authenticated;

-- The group's agenda. In this version it stands in for Farmaos: rows carry a
-- synthetic Farmaos reference, and the app labels them as a demo integration.
create table public.clinic_appointments (
  id            bigint generated always as identity primary key,
  request_id    bigint not null references public.package_requests (id) on delete cascade,
  scheduled_for timestamptz not null,
  location      text not null default '' check (length(location) <= 200),
  care_team     jsonb not null default '{}' check (pg_column_size(care_team) <= 4000),
  farmaos_ref   text not null check (length(farmaos_ref) <= 60),
  notes         text not null default '' check (length(notes) <= 2000),
  created_by    text not null default auth.uid() references auth."user"(id),
  created_at    timestamptz not null default now()
);

create index clinic_appointments_request_idx on public.clinic_appointments (request_id);
create index clinic_appointments_when_idx on public.clinic_appointments (scheduled_for);

alter table public.clinic_appointments enable row level security;
create policy "clinic_appointments_select_patient_or_staff" on public.clinic_appointments for select
  to authenticated using (
    exists (select 1 from public.clinic_staff s where s.user_id = (select auth.uid()))
    or exists (select 1 from public.package_requests r where r.id = request_id and r.owner_id = (select auth.uid()))
  );
create policy "clinic_appointments_staff_insert" on public.clinic_appointments for insert
  to authenticated with check (
    created_by = (select auth.uid())
    and exists (select 1 from public.clinic_staff s where s.user_id = (select auth.uid()))
  );
create policy "clinic_appointments_staff_update" on public.clinic_appointments for update
  to authenticated using (exists (select 1 from public.clinic_staff s where s.user_id = (select auth.uid())))
  with check (exists (select 1 from public.clinic_staff s where s.user_id = (select auth.uid())));
create policy "clinic_appointments_staff_delete" on public.clinic_appointments for delete
  to authenticated using (exists (select 1 from public.clinic_staff s where s.user_id = (select auth.uid())));
grant select, delete on public.clinic_appointments to authenticated;
grant insert (request_id, scheduled_for, location, care_team, farmaos_ref, notes) on public.clinic_appointments to authenticated;
grant update (scheduled_for, location, care_team, notes) on public.clinic_appointments to authenticated;

-- The discharge summary the team writes after the procedure, in both languages,
-- so the patient can take it home to their own doctor.
create table public.postop_summaries (
  id         bigint generated always as identity primary key,
  request_id bigint not null references public.package_requests (id) on delete cascade,
  owner_id   text not null references auth."user"(id) on delete cascade,
  author_id  text not null default auth.uid() references auth."user"(id),
  -- { en: { procedure, date, discharge_meds, care, warning_signs, follow_up }, es: { ... } }
  content    jsonb not null check (jsonb_typeof(content) = 'object' and pg_column_size(content) <= 60000),
  created_at timestamptz not null default now()
);

create index postop_summaries_owner_idx on public.postop_summaries (owner_id, created_at desc);
create index postop_summaries_request_idx on public.postop_summaries (request_id);

alter table public.postop_summaries enable row level security;
create policy "postop_summaries_select_patient_or_staff" on public.postop_summaries for select
  to authenticated using (
    owner_id = (select auth.uid())
    or exists (select 1 from public.clinic_staff s where s.user_id = (select auth.uid()))
  );
-- Staff write it, only for the patient who sent that request.
create policy "postop_summaries_staff_insert" on public.postop_summaries for insert
  to authenticated with check (
    author_id = (select auth.uid())
    and exists (select 1 from public.clinic_staff s where s.user_id = (select auth.uid()))
    and exists (select 1 from public.package_requests r where r.id = request_id and r.owner_id = postop_summaries.owner_id)
  );
grant select on public.postop_summaries to authenticated;
grant insert (request_id, owner_id, content) on public.postop_summaries to authenticated;
