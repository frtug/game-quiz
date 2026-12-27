-- Badges viewers reach by winning Auric coins. For a badge, price is the total needed; nothing is spent.
-- Run in the Supabase SQL Editor after coin-wallet.sql. Safe to re-run; deletes nothing.
-- If you ran an earlier version of this file, you do not need to run it again.

alter table public.coin_items add column if not exists kind text not null default 'item' check (kind in ('item', 'badge'));
alter table public.coin_items add column if not exists emoji text not null default '' check (length(emoji) <= 16);
alter table public.coin_redemptions add column if not exists kind text not null default 'item' check (kind in ('item', 'badge'));
