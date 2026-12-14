-- create labs and consult notes: lab results the patient confirmed, and notes
-- that prepare a doctor's visit. Owner-only, like the health profile.

create table public.lab_results (
  id             bigint generated always as identity primary key,
  owner_id       text not null default auth.uid() references auth."user"(id) on delete cascade,
  taken_on       date,
  lab_name       text not null default '' check (length(lab_name) <= 200),
  test_name      text not null check (length(test_name) between 1 and 200),
  value_text     text not null check (length(value_text) between 1 and 100),
  value_num      numeric,
  unit           text not null default '' check (length(unit) <= 40),
  ref_low        numeric,
  ref_high       numeric,
  ref_text       text not null default '' check (length(ref_text) <= 120),
  -- The flag compares the value with the reference range printed on the report.
  flag           text not null default 'unknown' check (flag in ('low', 'normal', 'high', 'abnormal', 'unknown')),
  -- Plain-language explanations: information only, never a diagnosis.
  explanation_en text not null default '' check (length(explanation_en) <= 1500),
  explanation_es text not null default '' check (length(explanation_es) <= 1500),
  source         text not null default 'manual' check (source in ('manual', 'lab_scan')),
  created_at     timestamptz not null default now()
);

create table public.consult_notes (
  id         bigint generated always as identity primary key,
  owner_id   text not null default auth.uid() references auth."user"(id) on delete cascade,
  title      text not null default '' check (length(title) <= 200),
  visit_date date,
  -- What the patient wrote, in their own words.
  raw_notes  text not null default '' check (length(raw_notes) <= 6000),
  -- The organized version the patient reviewed: { en: {...}, es: {...} }.
  structured jsonb not null default '{}' check (pg_column_size(structured) <= 40000),
  language   text not null default 'en' check (language in ('en', 'es')),
  created_at timestamptz not null default now()
);

create index lab_results_owner_idx on public.lab_results (owner_id, taken_on desc);
create index consult_notes_owner_idx on public.consult_notes (owner_id, created_at desc);

do $$
declare
  t text;
begin
  foreach t in array array['lab_results', 'consult_notes']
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
