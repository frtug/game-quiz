-- Shop items that play an effect on the overlay. Run in the Supabase SQL Editor after coin-badges.sql. Safe to re-run; changes no data.
alter table public.coin_items add column if not exists effect text not null default '' check (length(effect) <= 20);
