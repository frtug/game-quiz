-- Lets the StreamElements bot answer !coins in chat. Run in the Supabase SQL Editor after coin-wallet.sql. Safe to re-run; changes no data.
-- Returns one viewer's balance in one streamer's channel, or null when they have no wallet. It cannot list viewers.
create or replace function public.coin_balance(p_owner uuid, p_provider text, p_viewer_id text, p_name text)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select balance from public.coin_wallets where owner_id = p_owner and provider = p_provider and viewer_id = p_viewer_id),
    -- The bot may know the viewer under another id. Use the name, but only when a single wallet has it.
    (select min(balance) from public.coin_wallets
      where owner_id = p_owner and provider = p_provider and lower(name) = lower(left(p_name, 24)) having count(*) = 1)
  );
$$;
revoke execute on function public.coin_balance(uuid, text, text, text) from public;
grant execute on function public.coin_balance(uuid, text, text, text) to anon, authenticated;
