-- Daily symptom log, inspired by apps like Juno: a patient logs how they feel
-- over several days, sees it as a simple history, and once there's enough of
-- it, turns it into an organized report for their doctor (reusing the same
-- /api/ai/consult summarizer and consult_notes table "Prepare my visit" uses —
-- a symptom log is just notes gathered over several days instead of one sitting).

create table public.symptom_logs (
  id        bigint generated always as identity primary key,
  owner_id  text not null default auth.uid() references auth."user" (id) on delete cascade,
  severity  text not null check (severity in ('mild', 'moderate', 'severe')),
  note      text not null default '' check (char_length(note) <= 2000),
  logged_at date not null default current_date,
  created_at timestamptz not null default now()
);

create index symptom_logs_owner_idx on public.symptom_logs (owner_id, logged_at desc);

alter table public.symptom_logs enable row level security;

-- Private to the patient, like consult_notes and visit_understandings — nobody
-- else reads this (not even staff), it's their own day-to-day tracking.
create policy "symptom_logs_own" on public.symptom_logs for select
  to authenticated using (owner_id = (select auth.uid()));
create policy "symptom_logs_insert_own" on public.symptom_logs for insert
  to authenticated with check (owner_id = (select auth.uid()));
create policy "symptom_logs_delete_own" on public.symptom_logs for delete
  to authenticated using (owner_id = (select auth.uid()));

grant select, insert, delete on public.symptom_logs to authenticated;
