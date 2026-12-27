-- Coin wallets, collectibles and redeeming. Run in the Supabase SQL Editor after auric-coins.sql. Safe to re-run; deletes no data.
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
