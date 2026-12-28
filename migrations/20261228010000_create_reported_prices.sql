-- The patient-reported half of price intelligence (see the "recovery finder"
-- migration's comment on why there's no live scraper against pharmacy chains).
-- Instead of pulling a price, a patient who already bought something logs what
-- they paid. Starts empty and grows only from real purchases — no pharmacy's
-- data, no invented numbers.

create table public.reported_prices (
  id          bigint generated always as identity primary key,
  item_id     bigint references public.recovery_items (id) on delete set null,
  pharmacy_id bigint references public.nearby_pharmacies (id) on delete set null,
  price_mxn   numeric(10, 2) not null check (price_mxn > 0 and price_mxn < 100000),
  reported_by text not null default auth.uid() references auth."user" (id) on delete cascade,
  reported_at timestamptz not null default now()
);

create index reported_prices_item_idx on public.reported_prices (item_id, reported_at desc);

alter table public.reported_prices enable row level security;

-- Anyone signed in can add their own report. No update/delete: once logged,
-- a report is a fact about what happened, not something to edit later.
create policy "reported_prices_insert_own" on public.reported_prices for insert
  to authenticated with check (reported_by = (select auth.uid()));
grant insert (item_id, pharmacy_id, price_mxn) on public.reported_prices to authenticated;

-- Everyone can see the aggregate (what people paid, where, when) — but not
-- who reported it: reported_by has no select grant.
create policy "reported_prices_read_all" on public.reported_prices for select
  to anon, authenticated using (true);
grant select (id, item_id, pharmacy_id, price_mxn, reported_at) on public.reported_prices to anon, authenticated;
