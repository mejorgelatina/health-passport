-- create ai usage quota: every AI request (reading a prescription, explaining a
-- lab report, translating, organizing visit notes) costs money on the account,
-- so each signed-in user gets a fixed number per day. The server routes call
-- consume_ai_call() as the user before they call the model.

create table public.ai_usage (
  owner_id text not null default auth.uid() references auth."user"(id) on delete cascade,
  day      date not null default current_date,
  calls    int not null default 0,
  primary key (owner_id, day)
);

alter table public.ai_usage enable row level security;
create policy "ai_usage_select_own" on public.ai_usage for select
  to authenticated using ((select auth.uid()) = owner_id);
grant select on public.ai_usage to authenticated;

-- Counts one call for the signed-in user and says whether it is within today's limit.
-- The limit is fixed here, so a caller can't raise it.
create function public.consume_ai_call()
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid   text := (select auth.uid());
  total int;
begin
  if uid is null then
    return false;
  end if;
  insert into public.ai_usage (owner_id, day, calls)
  values (uid, current_date, 1)
  on conflict (owner_id, day) do update set calls = public.ai_usage.calls + 1
  returning calls into total;
  return total <= 40;
end;
$$;

revoke execute on function public.consume_ai_call() from public;
grant execute on function public.consume_ai_call() to authenticated;
