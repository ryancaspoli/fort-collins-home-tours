-- Fort Collins Home Tour Planner: database setup
-- Paste this whole file into Supabase -> SQL Editor -> New query, then press Run.
-- Safe to run more than once.

create extension if not exists pgcrypto;

-- A room is one shared trip. Everyone who knows the room code can join it.
create table if not exists public.rooms (
  code        text primary key,
  created_at  timestamptz not null default now()
);

create table if not exists public.homes (
  id              uuid primary key default gen_random_uuid(),
  room            text not null references public.rooms(code) on delete cascade,
  url             text,
  source          text,
  address         text not null,
  city            text,
  area            text not null default 'Other'
                  check (area in ('Fort Collins', 'Windsor', 'Other')),
  neighborhood    text,
  price           integer,
  beds            numeric,
  baths           numeric,
  sqft            integer,
  photo_url       text,
  added_by        text,
  created_at      timestamptz not null default now(),
  showing_status  text not null default 'none'
                  check (showing_status in ('none', 'requested', 'confirmed', 'unavailable')),
  showing_time    text,          -- "14:30" (24h, local Mountain time)
  tour_day        date           -- 2027-01-08 .. 2027-01-11, or null = not scheduled
);
create index if not exists homes_room_idx on public.homes(room);

create table if not exists public.ratings (
  room        text not null references public.rooms(code) on delete cascade,
  home_id     uuid not null references public.homes(id) on delete cascade,
  person      text not null,
  rating      text not null check (rating in ('must', 'maybe', 'pass')),
  updated_at  timestamptz not null default now(),
  primary key (home_id, person)
);
create index if not exists ratings_room_idx on public.ratings(room);

create table if not exists public.notes (
  id          uuid primary key default gen_random_uuid(),
  room        text not null references public.rooms(code) on delete cascade,
  home_id     uuid not null references public.homes(id) on delete cascade,
  author      text not null,
  body        text not null,
  kind        text not null default 'note' check (kind in ('note', 'highlight', 'dealbreaker')),
  is_private  boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists notes_room_idx on public.notes(room);

-- Send full rows on update/delete so every phone stays in sync.
alter table public.homes   replica identity full;
alter table public.ratings replica identity full;
alter table public.notes   replica identity full;

-- Lightweight access: the room code is the shared secret, no accounts.
alter table public.rooms   enable row level security;
alter table public.homes   enable row level security;
alter table public.ratings enable row level security;
alter table public.notes   enable row level security;

drop policy if exists "room access" on public.rooms;
drop policy if exists "room access" on public.homes;
drop policy if exists "room access" on public.ratings;
drop policy if exists "room access" on public.notes;
create policy "room access" on public.rooms   for all to anon, authenticated using (true) with check (true);
create policy "room access" on public.homes   for all to anon, authenticated using (true) with check (true);
create policy "room access" on public.ratings for all to anon, authenticated using (true) with check (true);
create policy "room access" on public.notes   for all to anon, authenticated using (true) with check (true);

-- Turn on live updates for the three shared tables.
do $$
declare t text;
begin
  foreach t in array array['homes', 'ratings', 'notes'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
