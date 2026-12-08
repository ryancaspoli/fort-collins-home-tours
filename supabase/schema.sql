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

-- v2: map, drive order, showing-day mode, must-haves, activity, photos
alter table public.rooms add column if not exists criteria jsonb not null
  default '{"minBeds":5,"maxPrice":null,"minSqft":null,"features":["3-car garage","Basement","Big yard","Move-in ready"]}'::jsonb;

alter table public.homes add column if not exists lat double precision;
alter table public.homes add column if not exists lng double precision;
alter table public.homes add column if not exists tour_order integer;
alter table public.homes add column if not exists visited_at timestamptz;
alter table public.homes add column if not exists features text[] not null default '{}';

-- After-showing scorecard, one per person per home (1-5 stars each)
create table if not exists public.scorecards (
  room        text not null references public.rooms(code) on delete cascade,
  home_id     uuid not null references public.homes(id) on delete cascade,
  person      text not null,
  kitchen     smallint check (kitchen between 1 and 5),
  yard        smallint check (yard between 1 and 5),
  garage      smallint check (garage between 1 and 5),
  layout      smallint check (layout between 1 and 5),
  updated_at  timestamptz not null default now(),
  primary key (home_id, person)
);
create index if not exists scorecards_room_idx on public.scorecards(room);

create table if not exists public.photos (
  id          uuid primary key default gen_random_uuid(),
  room        text not null references public.rooms(code) on delete cascade,
  home_id     uuid not null references public.homes(id) on delete cascade,
  author      text not null,
  path        text not null,
  created_at  timestamptz not null default now()
);
create index if not exists photos_room_idx on public.photos(room);

create table if not exists public.activity (
  id          uuid primary key default gen_random_uuid(),
  room        text not null references public.rooms(code) on delete cascade,
  actor       text not null,
  message     text not null,
  home_id     uuid references public.homes(id) on delete set null,
  created_at  timestamptz not null default now()
);
create index if not exists activity_room_idx on public.activity(room, created_at desc);

-- Send full rows on update/delete so every phone stays in sync.
alter table public.homes   replica identity full;
alter table public.ratings replica identity full;
alter table public.notes   replica identity full;
alter table public.rooms      replica identity full;
alter table public.scorecards replica identity full;
alter table public.photos     replica identity full;
alter table public.activity   replica identity full;

-- Lightweight access: the room code is the shared secret, no accounts.
alter table public.rooms   enable row level security;
alter table public.homes   enable row level security;
alter table public.ratings enable row level security;
alter table public.notes   enable row level security;
alter table public.scorecards enable row level security;
alter table public.photos     enable row level security;
alter table public.activity   enable row level security;

drop policy if exists "room access" on public.rooms;
drop policy if exists "room access" on public.homes;
drop policy if exists "room access" on public.ratings;
drop policy if exists "room access" on public.notes;
create policy "room access" on public.rooms   for all to anon, authenticated using (true) with check (true);
create policy "room access" on public.homes   for all to anon, authenticated using (true) with check (true);
create policy "room access" on public.ratings for all to anon, authenticated using (true) with check (true);
create policy "room access" on public.notes   for all to anon, authenticated using (true) with check (true);
drop policy if exists "room access" on public.scorecards;
drop policy if exists "room access" on public.photos;
drop policy if exists "room access" on public.activity;
create policy "room access" on public.scorecards for all to anon, authenticated using (true) with check (true);
create policy "room access" on public.photos     for all to anon, authenticated using (true) with check (true);
create policy "room access" on public.activity   for all to anon, authenticated using (true) with check (true);

-- Turn on live updates for the shared tables.
do $$
declare t text;
begin
  foreach t in array array['homes', 'ratings', 'notes', 'rooms', 'scorecards', 'photos', 'activity'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- Photo storage: a public bucket the app uploads showing photos into.
insert into storage.buckets (id, name, public)
values ('photos', 'photos', true)
on conflict (id) do nothing;

drop policy if exists "photos upload" on storage.objects;
drop policy if exists "photos read" on storage.objects;
drop policy if exists "photos delete" on storage.objects;
create policy "photos upload" on storage.objects for insert to anon, authenticated with check (bucket_id = 'photos');
create policy "photos read"   on storage.objects for select to anon, authenticated using (bucket_id = 'photos');
create policy "photos delete" on storage.objects for delete to anon, authenticated using (bucket_id = 'photos');

-- v3: swipe deck. Candidate homes (found by a search) that Ryan and Madison swipe on.
create table if not exists public.swipe_candidates (
  id             uuid primary key default gen_random_uuid(),
  room           text not null references public.rooms(code) on delete cascade,
  address        text not null,
  city           text,
  area           text not null default 'Other' check (area in ('Fort Collins', 'Windsor', 'Other')),
  price          integer,
  beds           numeric,
  baths          numeric,
  sqft           integer,
  photo_url      text,
  listing_url    text,
  source         text,
  match_reasons  text[] not null default '{}',
  added_at       timestamptz not null default now(),
  home_id        uuid references public.homes(id) on delete set null  -- set once it's on the touring list
);
create unique index if not exists swipe_candidates_room_address_idx on public.swipe_candidates(room, lower(address));

create table if not exists public.swipes (
  room          text not null references public.rooms(code) on delete cascade,
  candidate_id  uuid not null references public.swipe_candidates(id) on delete cascade,
  voter         text not null check (voter in ('Ryan', 'Madison')),
  direction     text not null check (direction in ('left', 'right', 'up')),
  created_at    timestamptz not null default now(),
  primary key (candidate_id, voter)
);
create index if not exists swipes_room_idx on public.swipes(room);

alter table public.swipe_candidates replica identity full;
alter table public.swipes           replica identity full;
alter table public.swipe_candidates enable row level security;
alter table public.swipes           enable row level security;
drop policy if exists "room access" on public.swipe_candidates;
drop policy if exists "room access" on public.swipes;
create policy "room access" on public.swipe_candidates for all to anon, authenticated using (true) with check (true);
create policy "room access" on public.swipes           for all to anon, authenticated using (true) with check (true);

do $$
declare t text;
begin
  foreach t in array array['swipe_candidates', 'swipes'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- v4: several listing photos per home, for flipping through on cards and home pages.
alter table public.swipe_candidates add column if not exists photo_urls text[] not null default '{}';
alter table public.homes            add column if not exists photo_urls text[] not null default '{}';

-- v5: a room label for each photo ("Kitchen", "Backyard"...) and highlights spotted in the photos.
alter table public.swipe_candidates add column if not exists photo_labels text[] not null default '{}';
alter table public.homes            add column if not exists photo_labels text[] not null default '{}';
alter table public.swipe_candidates add column if not exists highlights   text[] not null default '{}';
alter table public.homes            add column if not exists highlights   text[] not null default '{}';
alter table public.swipe_candidates add column if not exists zillow_url   text;
alter table public.homes            add column if not exists zillow_url   text;
alter table public.swipe_candidates add column if not exists realtor_url  text;
alter table public.homes            add column if not exists realtor_url  text;

-- Newer Supabase projects don't grant table access to the API roles by default.
-- Without this the app shows "permission denied for table rooms".
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to anon, authenticated;
