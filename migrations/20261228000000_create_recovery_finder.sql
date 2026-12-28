-- Helps a patient who doesn't know the city or the language find what they need
-- during recovery (dressings, OTC meds, a brace, etc.) and where to find it
-- nearby. Deliberately NOT a live price comparator across pharmacy chains:
-- those sites run bot protection (confirmed on fahorro.com: Incapsula +
-- CAPTCHA), and bypassing that is not something this project does. Instead:
-- a curated checklist (what to look for) and a curated list of real nearby
-- pharmacies (where), both entered by the medical group's team, not scraped.

create table public.recovery_items (
  id          bigint generated always as identity primary key,
  specialty   text not null check (length(specialty) <= 60),
  name_en     text not null check (length(name_en) <= 200),
  name_es     text not null check (length(name_es) <= 200),
  why_en      text not null default '' check (length(why_en) <= 500),
  why_es      text not null default '' check (length(why_es) <= 500),
  -- A typical price the team observed or estimated, in MXN. Not a live quote
  -- from any pharmacy — shown as "approximate" in the UI, always.
  typical_price_mxn numeric(10, 2) check (typical_price_mxn >= 0),
  is_demo     boolean not null default true,
  active      boolean not null default true,
  sort        int not null default 0
);

alter table public.recovery_items enable row level security;
create policy "recovery_items_read_active" on public.recovery_items for select
  to anon, authenticated using (active);
grant select on public.recovery_items to anon, authenticated;

-- Real pharmacies near the group's clinic/partner hotels, entered by staff
-- (address, phone, hours) — never prices scraped from their sites.
create table public.nearby_pharmacies (
  id          bigint generated always as identity primary key,
  name        text not null check (length(name) <= 160),
  address     text not null default '' check (length(address) <= 300),
  phone       text not null default '' check (length(phone) <= 40),
  hours_en    text not null default '' check (length(hours_en) <= 200),
  hours_es    text not null default '' check (length(hours_es) <= 200),
  lat         numeric(9, 6),
  lng         numeric(9, 6),
  is_demo     boolean not null default true,
  active      boolean not null default true,
  sort        int not null default 0
);

alter table public.nearby_pharmacies enable row level security;
create policy "nearby_pharmacies_read_active" on public.nearby_pharmacies for select
  to anon, authenticated using (active);
grant select on public.nearby_pharmacies to anon, authenticated;

insert into public.recovery_items (specialty, name_en, name_es, why_en, why_es, typical_price_mxn, sort) values
  ('plastic_surgery', 'Compression garment', 'Faja de compresión', 'Reduces swelling and supports healing tissue.', 'Reduce la inflamación y sostiene el tejido en recuperación.', 650, 1),
  ('plastic_surgery', 'Sterile gauze and tape', 'Gasa estéril y cinta', 'For dressing changes at home.', 'Para cambios de curación en casa.', 180, 2),
  ('plastic_surgery', 'Acetaminophen (paracetamol)', 'Paracetamol', 'Common pain reliever used after surgery; confirm with your care team.', 'Analgésico común tras cirugía; confirma con tu equipo médico.', 90, 3),
  ('orthopedics', 'Crutches or knee brace', 'Muletas o rodillera', 'Support while the joint heals.', 'Soporte mientras sana la articulación.', 900, 1),
  ('orthopedics', 'Ice packs', 'Compresas frías', 'Helps with swelling in the first days.', 'Ayuda con la inflamación los primeros días.', 150, 2),
  ('dentistry', 'Soft-bristle toothbrush', 'Cepillo de cerdas suaves', 'Gentler on the surgical site.', 'Más suave en la zona operada.', 70, 1),
  ('dentistry', 'Antiseptic mouth rinse', 'Enjuague antiséptico', 'Keeps the area clean while it heals.', 'Mantiene limpia la zona mientras sana.', 140, 2);

insert into public.nearby_pharmacies (name, address, phone, hours_en, hours_es, sort) values
  ('[Demo] Farmacia del centro', 'Fictional address near the partner hospital — demo data', '[Demo] +52 55 0000 0000', 'Open 24 hours (demo)', 'Abierta 24 horas (demo)', 1),
  ('[Demo] Farmacia del hotel asociado', 'Fictional address near the partner hotel — demo data', '[Demo] +52 55 0000 0001', '8:00–22:00 (demo)', '8:00–22:00 (demo)', 2);
