-- create visit understandings: a photo of a doctor's note, prescription, lab
-- order, discharge summary or referral is turned into a short, bilingual,
-- structured reading (what happened, what changed, action items, questions to
-- ask). Owner-only, like lab_results and consult_notes.

create table public.visit_understandings (
  id                 bigint generated always as identity primary key,
  owner_id           text not null default auth.uid() references auth."user"(id) on delete cascade,
  doc_type           text not null default 'medical_note' check (doc_type in ('prescription', 'lab_order', 'discharge', 'referral', 'medical_note')),
  title              text not null default '' check (length(title) <= 200),
  visit_date         date,
  -- The structured reading, saved once reviewed: { en: {...}, es: {...} }.
  structured         jsonb not null default '{}' check (pg_column_size(structured) <= 40000),
  language           text not null default 'en' check (language in ('en', 'es')),
  created_at         timestamptz not null default now()
);

create index visit_understandings_owner_idx on public.visit_understandings (owner_id, created_at desc);

alter table public.visit_understandings enable row level security;
create policy visit_understandings_select_own on public.visit_understandings for select to authenticated using ((select auth.uid()) = owner_id);
create policy visit_understandings_insert_own on public.visit_understandings for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy visit_understandings_update_own on public.visit_understandings for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy visit_understandings_delete_own on public.visit_understandings for delete to authenticated using ((select auth.uid()) = owner_id);
grant select, insert, update, delete on public.visit_understandings to authenticated;
