-- Game Quiz schema. Run once in the Realm Explorer Supabase project (SQL Editor).
-- Each signed-in user manages only their own questions (Row Level Security).

create table if not exists public.quiz_questions (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  game         text not null,                       -- e.g. 'dbd'
  type         text not null,                       -- e.g. 'icon', 'explain'
  answer       text not null check (length(answer) between 1 and 80),
  description  text not null default '',
  image_url    text not null default '',
  hints        jsonb not null default '[]'::jsonb,  -- array of strings, revealed in order
  difficulty   text not null default 'medium' check (difficulty in ('easy', 'medium', 'hard')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists quiz_questions_owner_game_idx
  on public.quiz_questions (owner_id, game);

alter table public.quiz_questions enable row level security;

drop policy if exists "quiz_questions_select_own" on public.quiz_questions;
create policy "quiz_questions_select_own" on public.quiz_questions
  for select using (auth.uid() = owner_id);

drop policy if exists "quiz_questions_insert_own" on public.quiz_questions;
create policy "quiz_questions_insert_own" on public.quiz_questions
  for insert with check (auth.uid() = owner_id);

drop policy if exists "quiz_questions_update_own" on public.quiz_questions;
create policy "quiz_questions_update_own" on public.quiz_questions
  for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

drop policy if exists "quiz_questions_delete_own" on public.quiz_questions;
create policy "quiz_questions_delete_own" on public.quiz_questions
  for delete using (auth.uid() = owner_id);
