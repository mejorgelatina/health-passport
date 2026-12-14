-- create health profile: the patient's own medical record.
-- Every table here is owner-only: a signed-in user reads and writes only rows
-- whose owner_id is their own id. Nothing is readable signed out.

create table public.profiles (
  owner_id           text primary key default auth.uid() references auth."user"(id) on delete cascade,
  full_name          text not null default '' check (length(full_name) <= 200),
  date_of_birth      date,
  sex                text check (sex in ('female', 'male', 'intersex', 'other', 'unspecified')),
  blood_type         text check (blood_type in ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown')),
  height_cm          numeric(5, 1) check (height_cm between 30 and 260),
  weight_kg          numeric(5, 1) check (weight_kg between 1 and 400),
  preferred_language text not null default 'en' check (preferred_language in ('en', 'es')),
  country            text not null default '' check (length(country) <= 80),
  notes              text not null default '' check (length(notes) <= 2000),
  updated_at         timestamptz not null default now()
);

create table public.allergies (
  id         bigint generated always as identity primary key,
  owner_id   text not null default auth.uid() references auth."user"(id) on delete cascade,
  substance  text not null check (length(substance) between 1 and 200),
  reaction   text not null default '' check (length(reaction) <= 500),
  severity   text not null default 'unknown'
             check (severity in ('mild', 'moderate', 'severe', 'life_threatening', 'unknown')),
  created_at timestamptz not null default now()
);

create table public.medications (
  id           bigint generated always as identity primary key,
  owner_id     text not null default auth.uid() references auth."user"(id) on delete cascade,
  name         text not null check (length(name) between 1 and 200),
  dose         text not null default '' check (length(dose) <= 120),
  frequency    text not null default '' check (length(frequency) <= 200),
  times        text[] not null default '{}' check (cardinality(times) <= 12),
  route        text not null default 'oral'
               check (route in ('oral', 'topical', 'injection', 'inhaled', 'sublingual', 'other')),
  instructions text not null default '' check (length(instructions) <= 1000),
  start_date   date,
  end_date     date,
  active       boolean not null default true,
  -- 'prescription_scan' rows were read from a photo and confirmed by the patient before saving.
  source       text not null default 'manual' check (source in ('manual', 'prescription_scan')),
  created_at   timestamptz not null default now()
);

create table public.conditions (
  id         bigint generated always as identity primary key,
  owner_id   text not null default auth.uid() references auth."user"(id) on delete cascade,
  name       text not null check (length(name) between 1 and 200),
  since      text not null default '' check (length(since) <= 40),
  status     text not null default 'active' check (status in ('active', 'resolved')),
  notes      text not null default '' check (length(notes) <= 1000),
  created_at timestamptz not null default now()
);

create table public.surgeries (
  id           bigint generated always as identity primary key,
  owner_id     text not null default auth.uid() references auth."user"(id) on delete cascade,
  procedure    text not null check (length(procedure) between 1 and 200),
  performed_on date,
  facility     text not null default '' check (length(facility) <= 200),
  notes        text not null default '' check (length(notes) <= 1000),
  created_at   timestamptz not null default now()
);

create table public.emergency_contacts (
  id           bigint generated always as identity primary key,
  owner_id     text not null default auth.uid() references auth."user"(id) on delete cascade,
  name         text not null check (length(name) between 1 and 200),
  relationship text not null default '' check (length(relationship) <= 80),
  phone        text not null default '' check (length(phone) <= 40),
  email        text not null default '' check (length(email) <= 200),
  language     text not null default 'en' check (language in ('en', 'es')),
  created_at   timestamptz not null default now()
);

-- Indexes on every owner column: each policy filters on it.
create index allergies_owner_idx on public.allergies (owner_id);
create index medications_owner_idx on public.medications (owner_id);
create index conditions_owner_idx on public.conditions (owner_id);
create index surgeries_owner_idx on public.surgeries (owner_id);
create index emergency_contacts_owner_idx on public.emergency_contacts (owner_id);

-- Owner-only access: RLS on, one policy per operation, and the grant.
do $$
declare
  t text;
begin
  foreach t in array array['profiles', 'allergies', 'medications', 'conditions', 'surgeries', 'emergency_contacts']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for select to authenticated using ((select auth.uid()) = owner_id)', t || '_select_own', t);
    execute format('create policy %I on public.%I for insert to authenticated with check ((select auth.uid()) = owner_id)', t || '_insert_own', t);
    execute format('create policy %I on public.%I for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id)', t || '_update_own', t);
    execute format('create policy %I on public.%I for delete to authenticated using ((select auth.uid()) = owner_id)', t || '_delete_own', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end
$$;
