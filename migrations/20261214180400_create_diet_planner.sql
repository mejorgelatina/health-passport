-- create diet planner: meals planned per day and the shopping list that goes with
-- them (carried over from the grocery-planner prototype). Owner-only.

create table public.meals (
  id         bigint generated always as identity primary key,
  owner_id   text not null default auth.uid() references auth."user"(id) on delete cascade,
  day        date not null,
  slot       text not null default 'lunch' check (slot in ('breakfast', 'lunch', 'dinner', 'snack')),
  name       text not null check (length(name) between 1 and 200),
  notes      text not null default '' check (length(notes) <= 500),
  created_at timestamptz not null default now()
);

create table public.grocery_items (
  id         bigint generated always as identity primary key,
  owner_id   text not null default auth.uid() references auth."user"(id) on delete cascade,
  name       text not null check (length(name) between 1 and 200),
  quantity   text not null default '' check (length(quantity) <= 40),
  done       boolean not null default false,
  created_at timestamptz not null default now()
);

create index meals_owner_idx on public.meals (owner_id, day);
create index grocery_items_owner_idx on public.grocery_items (owner_id);

do $$
declare
  t text;
begin
  foreach t in array array['meals', 'grocery_items']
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
