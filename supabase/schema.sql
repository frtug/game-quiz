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
-- Coins stay empty until the streamer's quiz page scores the answer, and viewers cannot set them.
alter table public.quiz_guesses add column if not exists coins integer;

drop policy if exists "guesses_insert_public" on public.quiz_guesses;
create policy "guesses_insert_public" on public.quiz_guesses
  for insert with check (correct = false and coins is null);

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

-- 4) Question approval ------------------------------------------------------
--  * Anyone signed in can add questions. They start as 'pending' and only show to everyone once approved.
--  * Admins and managers (rows in quiz_roles) approve or reject. Roles are granted in the SQL Editor only.
--  * Editing a question sends it back to 'pending' for another review.
--  * Existing questions default to 'approved', so the current question bank keeps working.

alter table public.quiz_questions add column if not exists status text not null default 'approved';
alter table public.quiz_questions drop constraint if exists quiz_questions_status_check;
alter table public.quiz_questions add constraint quiz_questions_status_check check (status in ('pending', 'approved', 'rejected'));
alter table public.quiz_questions add column if not exists review_note text not null default '';
alter table public.quiz_questions add column if not exists reviewed_by uuid references auth.users (id) on delete set null;
alter table public.quiz_questions add column if not exists reviewed_at timestamptz;

create table if not exists public.quiz_roles (
  user_id  uuid primary key references auth.users (id) on delete cascade,
  role     text not null check (role in ('admin', 'manager'))
);

alter table public.quiz_roles enable row level security;

drop policy if exists "roles_select_own" on public.quiz_roles;
create policy "roles_select_own" on public.quiz_roles
  for select using (auth.uid() = user_id);
-- No insert/update/delete policies: add admins and managers in the SQL Editor, e.g.
--   insert into public.quiz_roles (user_id, role) values ('<user uuid>', 'admin');

create or replace function public.is_moderator()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.quiz_roles where user_id = auth.uid());
$$;

-- Guard: only admins and managers can approve or reject. Everyone else's changes go back to 'pending'.
-- Requests made without a user (SQL Editor, seed scripts) are not changed.
create or replace function public.quiz_questions_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or public.is_moderator() then
    if tg_op = 'UPDATE' and new.status is distinct from old.status then
      new.reviewed_by := auth.uid();
      new.reviewed_at := now();
    end if;
    return new;
  end if;

  new.status := 'pending';
  new.review_note := '';
  new.reviewed_by := null;
  new.reviewed_at := null;
  return new;
end;
$$;

drop trigger if exists quiz_questions_guard on public.quiz_questions;
create trigger quiz_questions_guard
  before insert or update on public.quiz_questions
  for each row execute function public.quiz_questions_guard();

-- Public players see only approved questions. Owners see their own (any status); moderators see all.
drop policy if exists "quiz_questions_select_public" on public.quiz_questions;
create policy "quiz_questions_select_public" on public.quiz_questions
  for select using (status = 'approved' or auth.uid() = owner_id or public.is_moderator());

drop policy if exists "quiz_questions_update_own" on public.quiz_questions;
create policy "quiz_questions_update_own" on public.quiz_questions
  for update using (auth.uid() = owner_id or public.is_moderator())
  with check (auth.uid() = owner_id or public.is_moderator());

drop policy if exists "quiz_questions_delete_own" on public.quiz_questions;
create policy "quiz_questions_delete_own" on public.quiz_questions
  for delete using (auth.uid() = owner_id or public.is_moderator());

-- 5) Overlay designs (one per streamer): layout, colours, text, hints, timer and an optional custom template ----
create table if not exists public.quiz_overlay_designs (
  owner_id    uuid primary key references auth.users (id) on delete cascade,
  design      jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now()
);

alter table public.quiz_overlay_designs enable row level security;

drop policy if exists "designs_select_public" on public.quiz_overlay_designs;
create policy "designs_select_public" on public.quiz_overlay_designs
  for select using (true);

drop policy if exists "designs_insert_own" on public.quiz_overlay_designs;
create policy "designs_insert_own" on public.quiz_overlay_designs
  for insert with check (auth.uid() = owner_id);

drop policy if exists "designs_update_own" on public.quiz_overlay_designs;
create policy "designs_update_own" on public.quiz_overlay_designs
  for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'quiz_overlay_designs'
  ) then
    alter publication supabase_realtime add table public.quiz_overlay_designs;
  end if;
end $$;

-- ============================================================================
-- 6. Login sources: which site each sign-up or login happened on
-- ============================================================================
-- One row per sign-up or login, recorded by the site where the user signed in
-- (for example dbd.cabon.in for Realm Explorer, or the QuizCast domain).
-- Shared logins on .cabon.in do not add a row by themselves; only the action of signing in does.
create table if not exists public.auth_login_events (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  event       text not null check (event in ('signup', 'login')),
  app_host    text not null,        -- e.g. dbd.cabon.in (no path, no query)
  app_url     text,                 -- origin + path where sign-in started (no query or hash)
  referrer    text,
  created_at  timestamptz not null default now()
);

create index if not exists auth_login_events_user_idx on public.auth_login_events (user_id, created_at desc);
create index if not exists auth_login_events_host_idx on public.auth_login_events (app_host, created_at desc);

alter table public.auth_login_events enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.quiz_roles where user_id = auth.uid() and role = 'admin');
$$;

drop policy if exists "login_events_insert_own" on public.auth_login_events;
create policy "login_events_insert_own" on public.auth_login_events
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "login_events_select_own_or_admin" on public.auth_login_events;
create policy "login_events_select_own_or_admin" on public.auth_login_events
  for select using (auth.uid() = user_id or public.is_admin());

-- No update or delete policies: the history is append-only for everyone.
-- Filter examples for the SQL Editor (run as an admin):
--   -- every sign-up from one site
--   select u.email, e.app_host, e.created_at
--   from public.auth_login_events e join auth.users u on u.id = e.user_id
--   where e.event = 'signup' and e.app_host = 'dbd.cabon.in' order by e.created_at desc;
--   -- every site one user has logged in from
--   select app_host, event, created_at from public.auth_login_events
--   where user_id = '<user uuid>' order by created_at desc;
--   -- count of logins per site
--   select app_host, event, count(*) from public.auth_login_events group by 1, 2 order by 3 desc;

-- Each streamer's StreamElements overlay token, used by their quiz page to read chat.
-- Only the owner can read or change their own row. The overlay pages never read this table.
create table if not exists public.streamelements_connections (
  owner_id      uuid primary key references auth.users (id) on delete cascade,
  overlay_token text not null check (length(overlay_token) between 10 and 2000),
  updated_at    timestamptz not null default now()
);

alter table public.streamelements_connections enable row level security;

drop policy if exists "se_connections_owner" on public.streamelements_connections;
create policy "se_connections_owner" on public.streamelements_connections
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
