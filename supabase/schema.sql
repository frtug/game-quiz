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

-- Coin wallets, collectibles and redeeming (same as coin-wallet.sql).
--  * A wallet belongs to one viewer account (platform + account id) in one streamer's channel.
--  * Balances change only through the functions below, so nobody can set one directly from the browser.
--  * Every change is kept in coin_ledger.

-- Which chat account sent an answer. Empty for the guess page, where anyone can type any name.
alter table public.quiz_guesses add column if not exists provider text check (length(provider) between 1 and 20);
alter table public.quiz_guesses add column if not exists viewer_id text check (length(viewer_id) between 1 and 100);

-- Only the streamer's own quiz page may say which account an answer came from.
drop policy if exists "guesses_viewer_by_owner" on public.quiz_guesses;
create policy "guesses_viewer_by_owner" on public.quiz_guesses
  as restrictive for insert with check ((viewer_id is null and provider is null) or auth.uid() = owner_id);

create table if not exists public.coin_wallets (
  owner_id   uuid not null references auth.users (id) on delete cascade,
  provider   text not null,
  viewer_id  text not null,
  name       text not null,
  balance    integer not null default 0 check (balance >= 0),
  updated_at timestamptz not null default now(),
  primary key (owner_id, provider, viewer_id)
);

create table if not exists public.coin_items (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text not null check (length(name) between 1 and 40),
  image_url  text not null default '' check (image_url = '' or (image_url ~ '^https://' and length(image_url) <= 500)),
  price      integer not null check (price between 1 and 100000000),
  stock      integer check (stock >= 0),            -- empty means unlimited
  active     boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index if not exists coin_items_owner_name_idx on public.coin_items (owner_id, lower(name));

create table if not exists public.coin_redemptions (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null references auth.users (id) on delete cascade,
  provider   text not null,
  viewer_id  text not null,
  name       text not null,
  item_id    uuid references public.coin_items (id) on delete set null,
  item_name  text not null,
  price      integer not null,
  status     text not null default 'pending' check (status in ('pending', 'delivered', 'refunded')),
  message_id text not null,                         -- the chat message, so one message can never charge twice
  created_at timestamptz not null default now(),
  unique (owner_id, message_id)
);
create index if not exists coin_redemptions_owner_idx on public.coin_redemptions (owner_id, created_at desc);

create table if not exists public.coin_ledger (
  id            bigint generated always as identity primary key,
  owner_id      uuid not null references auth.users (id) on delete cascade,
  provider      text not null,
  viewer_id     text not null,
  amount        integer not null,
  kind          text not null check (kind in ('answer', 'redeem', 'refund')),
  guess_id      uuid references public.quiz_guesses (id) on delete set null,
  redemption_id uuid references public.coin_redemptions (id) on delete set null,
  created_at    timestamptz not null default now()
);
create index if not exists coin_ledger_guess_idx on public.coin_ledger (guess_id);
create index if not exists coin_ledger_viewer_idx on public.coin_ledger (owner_id, provider, viewer_id, created_at desc);

-- The latest !coins or !redeem reply, shown on the overlay.
create table if not exists public.coin_notices (
  owner_id   uuid primary key references auth.users (id) on delete cascade,
  notice     jsonb not null check (length(notice::text) <= 2000),
  updated_at timestamptz not null default now()
);

alter table public.coin_wallets enable row level security;
alter table public.coin_items enable row level security;
alter table public.coin_redemptions enable row level security;
alter table public.coin_ledger enable row level security;
alter table public.coin_notices enable row level security;

revoke all on public.coin_wallets, public.coin_redemptions, public.coin_ledger, public.coin_items, public.coin_notices from anon, authenticated;
grant select on public.coin_wallets, public.coin_redemptions, public.coin_ledger to authenticated;
grant select on public.coin_items, public.coin_notices to anon, authenticated;
grant insert, update, delete on public.coin_items to authenticated;
grant insert, update on public.coin_notices to authenticated;

drop policy if exists "wallets_select_owner" on public.coin_wallets;
create policy "wallets_select_owner" on public.coin_wallets for select using (auth.uid() = owner_id);
drop policy if exists "redemptions_select_owner" on public.coin_redemptions;
create policy "redemptions_select_owner" on public.coin_redemptions for select using (auth.uid() = owner_id);
drop policy if exists "ledger_select_owner" on public.coin_ledger;
create policy "ledger_select_owner" on public.coin_ledger for select using (auth.uid() = owner_id);

drop policy if exists "items_select" on public.coin_items;
create policy "items_select" on public.coin_items for select using (active or auth.uid() = owner_id);
drop policy if exists "items_write_owner" on public.coin_items;
create policy "items_write_owner" on public.coin_items for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

drop policy if exists "notices_select" on public.coin_notices;
create policy "notices_select" on public.coin_notices for select using (true);
drop policy if exists "notices_write_owner" on public.coin_notices;
create policy "notices_write_owner" on public.coin_notices for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- When an answer is scored (or its score changes), the viewer's wallet follows. A balance never drops below zero.
create or replace function public.coin_wallet_sync()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_balance integer;
  earlier integer;
  next_balance integer;
begin
  insert into public.coin_wallets (owner_id, provider, viewer_id, name)
    values (new.owner_id, new.provider, new.viewer_id, new.name)
    on conflict (owner_id, provider, viewer_id) do update set name = excluded.name, updated_at = now()
    returning balance into current_balance;
  -- Undo what this answer did before, then apply its new score.
  select coalesce(sum(amount), 0) into earlier from public.coin_ledger where guess_id = new.id;
  next_balance := greatest(0, greatest(0, current_balance - earlier) + coalesce(new.coins, 0));
  if next_balance <> current_balance then
    update public.coin_wallets set balance = next_balance
      where owner_id = new.owner_id and provider = new.provider and viewer_id = new.viewer_id;
    insert into public.coin_ledger (owner_id, provider, viewer_id, amount, kind, guess_id)
      values (new.owner_id, new.provider, new.viewer_id, next_balance - current_balance, 'answer', new.id);
  end if;
  return null;
end;
$$;

drop trigger if exists coin_wallet_sync on public.quiz_guesses;
create trigger coin_wallet_sync after update of coins on public.quiz_guesses
  for each row when (new.viewer_id is not null and new.provider is not null and new.coins is distinct from old.coins)
  execute function public.coin_wallet_sync();

-- Buys an item for a viewer in the signed-in streamer's channel. Returns what happened.
create or replace function public.redeem_coin_item(p_provider text, p_viewer_id text, p_name text, p_item_id uuid, p_message_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  have integer;
  item public.coin_items;
  bought uuid;
begin
  if me is null then raise exception 'Sign in first'; end if;
  -- Locking the wallet makes two purchases by the same viewer wait for each other.
  select balance into have from public.coin_wallets
    where owner_id = me and provider = p_provider and viewer_id = p_viewer_id for update;
  if exists (select 1 from public.coin_redemptions where owner_id = me and message_id = p_message_id) then
    return jsonb_build_object('status', 'duplicate');
  end if;
  select * into item from public.coin_items where id = p_item_id and owner_id = me and active for update;
  if item.id is null then return jsonb_build_object('status', 'gone'); end if;
  if item.stock = 0 then return jsonb_build_object('status', 'sold_out'); end if;
  if coalesce(have, 0) < item.price then
    return jsonb_build_object('status', 'short', 'balance', coalesce(have, 0), 'price', item.price);
  end if;
  update public.coin_wallets set balance = balance - item.price, updated_at = now()
    where owner_id = me and provider = p_provider and viewer_id = p_viewer_id;
  update public.coin_items set stock = stock - 1 where id = item.id and stock is not null;
  insert into public.coin_redemptions (owner_id, provider, viewer_id, name, item_id, item_name, price, message_id)
    values (me, p_provider, p_viewer_id, p_name, item.id, item.name, item.price, p_message_id) returning id into bought;
  insert into public.coin_ledger (owner_id, provider, viewer_id, amount, kind, redemption_id)
    values (me, p_provider, p_viewer_id, -item.price, 'redeem', bought);
  return jsonb_build_object('status', 'ok', 'balance', have - item.price, 'price', item.price);
end;
$$;

-- Marks a waiting redemption as delivered, or refunds it once: coins and stock go back.
create or replace function public.finish_redemption(p_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.coin_redemptions;
begin
  if p_status not in ('delivered', 'refunded') then raise exception 'Unknown status'; end if;
  update public.coin_redemptions set status = p_status
    where id = p_id and owner_id = auth.uid() and status = 'pending' returning * into r;
  if r.id is null then raise exception 'This redemption was already handled'; end if;
  if p_status = 'refunded' then
    update public.coin_wallets set balance = balance + r.price, updated_at = now()
      where owner_id = r.owner_id and provider = r.provider and viewer_id = r.viewer_id;
    update public.coin_items set stock = stock + 1 where id = r.item_id and stock is not null;
    insert into public.coin_ledger (owner_id, provider, viewer_id, amount, kind, redemption_id)
      values (r.owner_id, r.provider, r.viewer_id, r.price, 'refund', r.id);
  end if;
end;
$$;

revoke execute on function public.coin_wallet_sync() from public, anon, authenticated;
revoke execute on function public.redeem_coin_item(text, text, text, uuid, text) from public, anon;
revoke execute on function public.finish_redemption(uuid, text) from public, anon;
grant execute on function public.redeem_coin_item(text, text, text, uuid, text) to authenticated;
grant execute on function public.finish_redemption(uuid, text) to authenticated;

do $$
declare
  t text;
begin
  foreach t in array array['coin_notices', 'coin_redemptions'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- Badges viewers buy with Auric coins and wear next to their name.
-- Same as coin-badges.sql.

alter table public.coin_items add column if not exists kind text not null default 'item' check (kind in ('item', 'badge'));
alter table public.coin_items add column if not exists emoji text not null default '' check (length(emoji) <= 16);
alter table public.coin_redemptions add column if not exists kind text not null default 'item' check (kind in ('item', 'badge'));

-- The badge each viewer wears now. Public, because the overlays read it without signing in.
create table if not exists public.coin_badges (
  owner_id  uuid not null references auth.users (id) on delete cascade,
  provider  text not null,
  viewer_id text not null,
  item_id   uuid not null references public.coin_items (id) on delete cascade,
  primary key (owner_id, provider, viewer_id)
);
create index if not exists coin_badges_item_idx on public.coin_badges (item_id);
alter table public.coin_badges enable row level security;
revoke all on public.coin_badges from anon, authenticated;
grant select on public.coin_badges to anon, authenticated;
drop policy if exists "badges_select" on public.coin_badges;
create policy "badges_select" on public.coin_badges for select using (true);

-- A badge hidden from the shop still shows on the viewers who wear it.
drop policy if exists "items_select" on public.coin_items;
create policy "items_select" on public.coin_items for select
  using (active or auth.uid() = owner_id or exists (select 1 from public.coin_badges b where b.item_id = coin_items.id));

-- Buys an item for a viewer in the signed-in streamer's channel. Returns what happened.
create or replace function public.redeem_coin_item(p_provider text, p_viewer_id text, p_name text, p_item_id uuid, p_message_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  have integer;
  item public.coin_items;
  bought uuid;
begin
  if me is null then raise exception 'Sign in first'; end if;
  -- Locking the wallet makes two purchases by the same viewer wait for each other.
  select balance into have from public.coin_wallets
    where owner_id = me and provider = p_provider and viewer_id = p_viewer_id for update;
  if exists (select 1 from public.coin_redemptions where owner_id = me and message_id = p_message_id) then
    return jsonb_build_object('status', 'duplicate');
  end if;
  select * into item from public.coin_items where id = p_item_id and owner_id = me and active for update;
  if item.id is null then return jsonb_build_object('status', 'gone'); end if;
  if item.kind = 'badge' and exists (select 1 from public.coin_redemptions
      where owner_id = me and provider = p_provider and viewer_id = p_viewer_id and item_id = item.id and status <> 'refunded') then
    return jsonb_build_object('status', 'owned');
  end if;
  if item.stock = 0 then return jsonb_build_object('status', 'sold_out'); end if;
  if coalesce(have, 0) < item.price then
    return jsonb_build_object('status', 'short', 'balance', coalesce(have, 0), 'price', item.price);
  end if;
  update public.coin_wallets set balance = balance - item.price, updated_at = now()
    where owner_id = me and provider = p_provider and viewer_id = p_viewer_id;
  update public.coin_items set stock = stock - 1 where id = item.id and stock is not null;
  insert into public.coin_redemptions (owner_id, provider, viewer_id, name, item_id, item_name, price, message_id, kind, status)
    values (me, p_provider, p_viewer_id, p_name, item.id, item.name, item.price, p_message_id, item.kind,
      case when item.kind = 'badge' then 'delivered' else 'pending' end) returning id into bought;
  insert into public.coin_ledger (owner_id, provider, viewer_id, amount, kind, redemption_id)
    values (me, p_provider, p_viewer_id, -item.price, 'redeem', bought);
  -- A new badge goes on straight away.
  if item.kind = 'badge' then
    insert into public.coin_badges (owner_id, provider, viewer_id, item_id) values (me, p_provider, p_viewer_id, item.id)
      on conflict (owner_id, provider, viewer_id) do update set item_id = excluded.item_id;
  end if;
  return jsonb_build_object('status', 'ok', 'balance', have - item.price, 'price', item.price);
end;
$$;

-- Marks a waiting redemption as delivered, or refunds it once: coins and stock go back, and a badge comes off.
-- Badges are delivered the moment they are bought, so those can be refunded after delivery.
create or replace function public.finish_redemption(p_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.coin_redemptions;
begin
  if p_status not in ('delivered', 'refunded') then raise exception 'Unknown status'; end if;
  update public.coin_redemptions set status = p_status
    where id = p_id and owner_id = auth.uid() and (status = 'pending' or (kind = 'badge' and status = 'delivered' and p_status = 'refunded')) returning * into r;
  if r.id is null then raise exception 'This redemption was already handled'; end if;
  if p_status = 'refunded' then
    update public.coin_wallets set balance = balance + r.price, updated_at = now()
      where owner_id = r.owner_id and provider = r.provider and viewer_id = r.viewer_id;
    update public.coin_items set stock = stock + 1 where id = r.item_id and stock is not null;
    delete from public.coin_badges
      where owner_id = r.owner_id and provider = r.provider and viewer_id = r.viewer_id and item_id = r.item_id;
    insert into public.coin_ledger (owner_id, provider, viewer_id, amount, kind, redemption_id)
      values (r.owner_id, r.provider, r.viewer_id, r.price, 'refund', r.id);
  end if;
end;
$$;

-- Puts on a badge the viewer owns, or takes it off when p_item_id is null.
create or replace function public.equip_coin_badge(p_provider text, p_viewer_id text, p_item_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'Sign in first'; end if;
  if p_item_id is null then
    delete from public.coin_badges where owner_id = me and provider = p_provider and viewer_id = p_viewer_id;
    return jsonb_build_object('status', 'off');
  end if;
  if not exists (
    select 1 from public.coin_redemptions r join public.coin_items i on i.id = r.item_id
    where r.owner_id = me and r.provider = p_provider and r.viewer_id = p_viewer_id
      and r.item_id = p_item_id and r.status <> 'refunded' and i.kind = 'badge'
  ) then
    return jsonb_build_object('status', 'not_owned');
  end if;
  insert into public.coin_badges (owner_id, provider, viewer_id, item_id) values (me, p_provider, p_viewer_id, p_item_id)
    on conflict (owner_id, provider, viewer_id) do update set item_id = excluded.item_id;
  return jsonb_build_object('status', 'ok');
end;
$$;
revoke execute on function public.equip_coin_badge(text, text, uuid) from public, anon;
grant execute on function public.equip_coin_badge(text, text, uuid) to authenticated;

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'coin_badges') then
    alter publication supabase_realtime add table public.coin_badges;
  end if;
end $$;
