-- Game Quiz schema. Safe to re-run. Run in the Supabase SQL Editor (Realm Explorer project).
--  * Anyone can READ the question bank and the live overlay state (so players and OBS overlays work without sign-in).
--  * Only the owner can create, change or delete their questions and overlay state.

-- 1) Questions -----------------------------------------------------------
create table if not exists public.quiz_questions (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  game         text not null,                       -- e.g. 'dbd'
  mode         text not null default 'perks',       -- e.g. 'perks', 'killers', 'survivors', 'maps'
  type         text not null,                       -- 'icon' | 'explain'
  answer       text not null check (length(answer) between 1 and 80),
  description  text not null default '',
  image_url    text not null default '',
  hints        jsonb not null default '[]'::jsonb,  -- array of strings, revealed in order
  difficulty   text not null default 'medium' check (difficulty in ('easy', 'medium', 'hard')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- For databases created by the earlier schema:
alter table public.quiz_questions add column if not exists mode text not null default 'perks';

create index if not exists quiz_questions_game_mode_idx on public.quiz_questions (game, mode);

alter table public.quiz_questions enable row level security;

drop policy if exists "quiz_questions_select_own" on public.quiz_questions;
drop policy if exists "quiz_questions_select_public" on public.quiz_questions;
create policy "quiz_questions_select_public" on public.quiz_questions
  for select using (true);

drop policy if exists "quiz_questions_insert_own" on public.quiz_questions;
create policy "quiz_questions_insert_own" on public.quiz_questions
  for insert with check (auth.uid() = owner_id);

drop policy if exists "quiz_questions_update_own" on public.quiz_questions;
create policy "quiz_questions_update_own" on public.quiz_questions
  for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

drop policy if exists "quiz_questions_delete_own" on public.quiz_questions;
create policy "quiz_questions_delete_own" on public.quiz_questions
  for delete using (auth.uid() = owner_id);

-- 2) Live overlay state (one row per streamer) -----------------------------
create table if not exists public.quiz_overlay_state (
  owner_id    uuid primary key references auth.users (id) on delete cascade,
  state       jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now()
);

alter table public.quiz_overlay_state enable row level security;

drop policy if exists "overlay_select_public" on public.quiz_overlay_state;
create policy "overlay_select_public" on public.quiz_overlay_state
  for select using (true);

drop policy if exists "overlay_insert_own" on public.quiz_overlay_state;
create policy "overlay_insert_own" on public.quiz_overlay_state
  for insert with check (auth.uid() = owner_id);

drop policy if exists "overlay_update_own" on public.quiz_overlay_state;
create policy "overlay_update_own" on public.quiz_overlay_state
  for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- Push overlay changes to open overlay pages in real time.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'quiz_overlay_state'
  ) then
    alter publication supabase_realtime add table public.quiz_overlay_state;
  end if;
end $$;

-- 3) Chat guesses: viewers guess from /guess/<owner-id>; the streamer marks the right one ----
create table if not exists public.quiz_guesses (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references auth.users (id) on delete cascade,
  round_id    text not null check (length(round_id) between 1 and 80),
  name        text not null default 'Viewer' check (length(name) between 1 and 24),
  guess       text not null check (length(guess) between 1 and 80),
  correct     boolean not null default false,
  created_at  timestamptz not null default now()
);

create index if not exists quiz_guesses_owner_round_idx on public.quiz_guesses (owner_id, round_id);

alter table public.quiz_guesses enable row level security;

drop policy if exists "guesses_select_public" on public.quiz_guesses;
create policy "guesses_select_public" on public.quiz_guesses
  for select using (true);

-- Anyone may guess (no sign-in). Length limits above keep entries small.
drop policy if exists "guesses_insert_public" on public.quiz_guesses;
create policy "guesses_insert_public" on public.quiz_guesses
  for insert with check (true);

drop policy if exists "guesses_update_owner" on public.quiz_guesses;
create policy "guesses_update_owner" on public.quiz_guesses
  for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

drop policy if exists "guesses_delete_owner" on public.quiz_guesses;
create policy "guesses_delete_owner" on public.quiz_guesses
  for delete using (auth.uid() = owner_id);

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'quiz_guesses'
  ) then
    alter publication supabase_realtime add table public.quiz_guesses;
  end if;
end $$;
