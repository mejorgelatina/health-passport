-- Doctors who perform the group's packages. Public catalog data (name, credential,
-- certifications): anyone may read active rows, same as packages.
--
-- Demo rows (is_demo = true) are placeholders until the group gives us the real
-- team's names, cédulas and certifications — see docs/NAMING.md history and the
-- comment this replaces in src/app/clinic/page.tsx ("no doctor's name... appears
-- here"). Publishing a real doctor's name/credential needs their own consent,
-- separate from turning this feature on.

create table public.doctors (
  id                 bigint generated always as identity primary key,
  slug               text not null unique check (slug ~ '^[a-z0-9-]{3,60}$'),
  display_name       text not null check (length(display_name) <= 120),
  specialty          text not null check (length(specialty) <= 60),
  credential_label   text not null default '' check (length(credential_label) <= 200),
  certifications_en  text[] not null default '{}',
  certifications_es  text[] not null default '{}',
  bio_en             text not null default '' check (length(bio_en) <= 1000),
  bio_es             text not null default '' check (length(bio_es) <= 1000),
  photo_url          text not null default '' check (length(photo_url) <= 500),
  -- Demo rows carry fictional names and credentials and must be shown as such.
  is_demo            boolean not null default true,
  active             boolean not null default true,
  sort               int not null default 0
);

alter table public.doctors enable row level security;
create policy "doctors_read_active" on public.doctors for select
  to anon, authenticated using (active);
grant select on public.doctors to anon, authenticated;

-- Which doctors perform which package. A package can have more than one (e.g.
-- two surgeons who both do rhinoplasty); a doctor can appear on more than one package.
create table public.package_doctors (
  package_id bigint not null references public.packages (id) on delete cascade,
  doctor_id  bigint not null references public.doctors (id) on delete cascade,
  primary key (package_id, doctor_id)
);

alter table public.package_doctors enable row level security;
create policy "package_doctors_read" on public.package_doctors for select
  to anon, authenticated using (true);
grant select on public.package_doctors to anon, authenticated;

-- Which doctor the patient picked for their request. Nullable: older requests
-- predate this column, and a patient may not have a choice when a package has
-- only one doctor.
alter table public.package_requests add column doctor_id bigint references public.doctors (id);
grant insert (doctor_id) on public.package_requests to authenticated;

insert into public.doctors (slug, display_name, specialty, credential_label, certifications_en, certifications_es, bio_en, bio_es, sort) values
  ('demo-plastic-surgeon-1', 'Dr. [Demo] Alejandro Vega', 'plastic_surgery',
   'Cédula profesional y de especialidad (demo)',
   array['Board-certified plastic and reconstructive surgeon', 'Member, Mexican Council of Plastic Surgery (demo)'],
   array['Cirujano plástico y reconstructivo certificado', 'Miembro del Consejo Mexicano de Cirugía Plástica (demo)'],
   'Fictional profile for demo purposes.', 'Perfil ficticio para fines de demostración.', 1),
  ('demo-plastic-surgeon-2', 'Dra. [Demo] Renata Soto', 'plastic_surgery',
   'Cédula profesional y de especialidad (demo)',
   array['Board-certified plastic and reconstructive surgeon', 'Fellowship in aesthetic surgery (demo)'],
   array['Cirujana plástica y reconstructiva certificada', 'Fellowship en cirugía estética (demo)'],
   'Fictional profile for demo purposes.', 'Perfil ficticio para fines de demostración.', 2),
  ('demo-orthopedist-1', 'Dr. [Demo] Luis Herrera', 'orthopedics',
   'Cédula profesional y de especialidad (demo)',
   array['Board-certified orthopedic surgeon', 'Member, Mexican Federation of Orthopedics and Traumatology (demo)'],
   array['Cirujano ortopedista certificado', 'Miembro de la Federación Mexicana de Ortopedia y Traumatología (demo)'],
   'Fictional profile for demo purposes.', 'Perfil ficticio para fines de demostración.', 3),
  ('demo-dentist-1', 'Dra. [Demo] Paola Nieto', 'dentistry',
   'Cédula profesional (demo)',
   array['Implantology certification (demo)', 'Member, Mexican Dental Association (demo)'],
   array['Certificación en implantología (demo)', 'Miembro de la Asociación Dental Mexicana (demo)'],
   'Fictional profile for demo purposes.', 'Perfil ficticio para fines de demostración.', 4);

insert into public.package_doctors (package_id, doctor_id)
select p.id, d.id from public.packages p, public.doctors d
where (p.specialty = 'plastic_surgery' and d.slug in ('demo-plastic-surgeon-1', 'demo-plastic-surgeon-2'))
   or (p.specialty = 'orthopedics' and d.slug = 'demo-orthopedist-1')
   or (p.specialty = 'dentistry' and d.slug = 'demo-dentist-1');
