-- Seed: 16 Dead by Daylight questions built from the official Dead by Daylight site
-- (perk descriptions, perk icons and killer/survivor portraits).
-- Run ONCE in the Supabase SQL Editor after supabase/schema.sql.
-- Questions are owned by the first user in Authentication > Users. To use another user,
-- replace the select in v_owner with that user's id.

do $$
declare
  v_owner uuid := (select id from auth.users order by created_at limit 1);
begin
  if v_owner is null then
    raise exception 'No users yet. Sign up or sign in once first.';
  end if;

  insert into public.quiz_questions
    (owner_id, game, mode, type, answer, description, image_url, hints, difficulty)
  select v_owner, g, m, t, a, d, i, h::jsonb, df
  from (values
  ('dbd', $q$killers$q$, $q$icon$q$, $q$The Dredge$q$, $q$$q$, $q$https://assets.deadbydaylight.com/K28_The_Dredge_597e4f007c.png$q$, $j$["A Killer", "Name has 2 words · starts with 'D'", "One of their perks is Darkness Revealed"]$j$::jsonb, $q$hard$q$),
  ('dbd', $q$killers$q$, $q$icon$q$, $q$The Xenomorph$q$, $q$$q$, $q$https://assets.deadbydaylight.com/K33_The_Xenomorph_20e1743620.png$q$, $j$["A Killer", "Name has 2 words · starts with 'X'", "One of their perks is Ultimate Weapon"]$j$::jsonb, $q$medium$q$),
  ('dbd', $q$perks$q$, $q$icon$q$, $q$Bamboozle$q$, $q$$q$, $q$https://deadbydaylight.com/static/7fb23594d634255e8b6389d6e4f1ad92/388f3/clown_bamboozle_55b3767a48.png$q$, $j$["Belongs to a Killer", "Starts with 'B' · 1 word", "Used by The Clown"]$j$::jsonb, $q$easy$q$),
  ('dbd', $q$perks$q$, $q$explain$q$, $q$Parental Guidance$q$, $q$After stunning the Killer, your scratch marks, pools of blood, and grunts of pain are hidden for a brief duration.$q$, $q$$q$, $j$["Belongs to a Survivor", "Starts with 'P' · 2 words", "Used by Yoichi Asakawa"]$j$::jsonb, $q$easy$q$),
  ('dbd', $q$perks$q$, $q$icon$q$, $q$Beast of Prey$q$, $q$$q$, $q$https://deadbydaylight.com/static/b5622396532be1bd1e367e10928ac053/388f3/huntress_beast_of_prey_8420127ef6.png$q$, $j$["Belongs to a Killer", "Starts with 'B' · 3 words", "Used by The Huntress"]$j$::jsonb, $q$medium$q$),
  ('dbd', $q$killers$q$, $q$icon$q$, $q$Terrifier$q$, $q$$q$, $q$https://assets.deadbydaylight.com/K45_The_Terrifier_e634912c89.png$q$, $j$["A Killer", "Name has 1 word · starts with 'T'", "One of their perks is Funny Business"]$j$::jsonb, $q$easy$q$),
  ('dbd', $q$perks$q$, $q$explain$q$, $q$No Way Out$q$, $q$Whenever you hook a Survivor for the first time, gain a token. When a Survivor interacts with an exit gate switch once they have been powered, the Entity blocks both exit gate switches for a time based on the number of tokens in your possession.$q$, $q$$q$, $j$["Belongs to a Killer", "Starts with 'N' · 3 words", "Used by The Trickster"]$j$::jsonb, $q$medium$q$),
  ('dbd', $q$survivors$q$, $q$icon$q$, $q$Adam Francis$q$, $q$$q$, $q$https://assets.deadbydaylight.com/S14_Adam_Francis_5fbf921d02.png$q$, $j$["A Survivor", "Name has 2 words · starts with 'A'", "One of their perks is Diversion"]$j$::jsonb, $q$medium$q$),
  ('dbd', $q$perks$q$, $q$explain$q$, $q$Open-Handed$q$, $q$Increase the range of all aura-reading abilities, providing a wider picture of your surroundings.$q$, $q$$q$, $j$["Belongs to a Survivor", "Starts with 'O' · 1 word", "Used by Ace Visconti"]$j$::jsonb, $q$hard$q$),
  ('dbd', $q$survivors$q$, $q$icon$q$, $q$Vee Boonyasak$q$, $q$$q$, $q$https://assets.deadbydaylight.com/S49_Vee_Boonyasak_22abc69c8e.png$q$, $j$["A Survivor", "Name has 2 words · starts with 'V'", "One of their perks is Ghost Notes"]$j$::jsonb, $q$hard$q$),
  ('dbd', $q$perks$q$, $q$icon$q$, $q$Terminus$q$, $q$$q$, $q$https://deadbydaylight.com/static/91d625bbb103e63169c951ecd3eccfd5/5cdd8/AM_3607_DBD_CH_25_Perk_Icons_WEB_WESKER_Terminus_7d8241a249.png$q$, $j$["Belongs to a Killer", "Starts with 'T' · 1 word", "Used by The Mastermind"]$j$::jsonb, $q$hard$q$),
  ('dbd', $q$perks$q$, $q$icon$q$, $q$Stake out$q$, $q$$q$, $q$https://deadbydaylight.com/static/286747e4c62e2ab7305ec9d3b67b20c6/388f3/david_tapp_stake_out_e10982c89d.png$q$, $j$["Belongs to a Survivor", "Starts with 'S' · 2 words", "Used by Detective David Tapp"]$j$::jsonb, $q$hard$q$),
  ('dbd', $q$perks$q$, $q$explain$q$, $q$Reassurance$q$, $q$Your presence calms those in The Entity’s clutches. While next to a Hooked Survivor, you can activate this Perk to pause their Struggle progression for a duration. Their Struggle Skill Checks also pause during this time.$q$, $q$$q$, $j$["Belongs to a Survivor", "Starts with 'R' · 1 word", "Used by Rebecca Chambers"]$j$::jsonb, $q$easy$q$),
  ('dbd', $q$perks$q$, $q$icon$q$, $q$For The People$q$, $q$$q$, $q$https://deadbydaylight.com/static/7b277005734ae48d9e1cc5698213738c/388f3/zarina_for_the_people_96d194cd5b.png$q$, $j$["Belongs to a Survivor", "Starts with 'F' · 3 words", "Used by Zarina Kassir"]$j$::jsonb, $q$easy$q$),
  ('dbd', $q$survivors$q$, $q$icon$q$, $q$Renato Lyra$q$, $q$$q$, $q$https://assets.deadbydaylight.com/S36_Renato_Lyra_57d7806767.png$q$, $j$["A Survivor", "Name has 2 words · starts with 'R'", "One of their perks is Background Player"]$j$::jsonb, $q$easy$q$),
  ('dbd', $q$perks$q$, $q$explain$q$, $q$Pharmacy$q$, $q$You have a knack for finding medicine. Unlock chests at a high speed, with the first Chest guaranteeing a powerful Med-kit.$q$, $q$$q$, $j$["Belongs to a Survivor", "Starts with 'P' · 1 word", "Used by Quentin Smith"]$j$::jsonb, $q$medium$q$)
  ) as v(g, m, t, a, d, i, h, df);
end $$;
