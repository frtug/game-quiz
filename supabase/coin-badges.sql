-- Badges viewers buy with Auric coins and wear next to their name.
-- Run in the Supabase SQL Editor after coin-wallet.sql. Safe to re-run; deletes no data.
-- If you ever run coin-wallet.sql again, run this one again after it.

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
