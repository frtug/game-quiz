-- Seed: 16 Dead by Daylight questions built from the official Dead by Daylight site
-- (perk descriptions, perk icons and killer/survivor portraits).
-- Run ONCE in the Supabase SQL Editor after supabase/schema.sql.
-- Questions are owned by the first user in Authentication > Users. To assign them to
-- another user, replace the owner subquery below with that user's id, e.g.
--   '00000000-0000-0000-0000-000000000000'

insert into public.quiz_questions
  (owner_id, game, mode, type, answer, description, image_url, hints, difficulty)
select
  (select id from auth.users order by created_at limit 1),
  v.game, v.mode, v.type, v.answer, v.description, v.image_url, v.hints, v.difficulty
from (values
  ('dbd', 'killers', 'icon', 'The Dredge', '', 'https://assets.deadbydaylight.com/K28_The_Dredge_597e4f007c.png', '["A Killer", "Name has 2 words · starts with ''D''", "One of their perks is Darkness Revealed"]'::jsonb, 'hard'),
  ('dbd', 'killers', 'icon', 'The Xenomorph', '', 'https://assets.deadbydaylight.com/K33_The_Xenomorph_20e1743620.png', '["A Killer", "Name has 2 words · starts with ''X''", "One of their perks is Ultimate Weapon"]'::jsonb, 'medium'),
  ('dbd', 'perks', 'icon', 'Bamboozle', '', 'https://deadbydaylight.com/static/7fb23594d634255e8b6389d6e4f1ad92/388f3/clown_bamboozle_55b3767a48.png', '["Belongs to a Killer", "Starts with ''B'' · 1 word", "Used by The Clown"]'::jsonb, 'easy'),
  ('dbd', 'perks', 'explain', 'Parental Guidance', 'After stunning the Killer, your scratch marks, pools of blood, and grunts of pain are hidden for a brief duration.', '', '["Belongs to a Survivor", "Starts with ''P'' · 2 words", "Used by Yoichi Asakawa"]'::jsonb, 'easy'),
  ('dbd', 'perks', 'icon', 'Beast of Prey', '', 'https://deadbydaylight.com/static/b5622396532be1bd1e367e10928ac053/388f3/huntress_beast_of_prey_8420127ef6.png', '["Belongs to a Killer", "Starts with ''B'' · 3 words", "Used by The Huntress"]'::jsonb, 'medium'),
  ('dbd', 'killers', 'icon', 'Terrifier', '', 'https://assets.deadbydaylight.com/K45_The_Terrifier_e634912c89.png', '["A Killer", "Name has 1 word · starts with ''T''", "One of their perks is Funny Business"]'::jsonb, 'easy'),
  ('dbd', 'perks', 'explain', 'No Way Out', 'Whenever you hook a Survivor for the first time, gain a token. When a Survivor interacts with an exit gate switch once they have been powered, the Entity blocks both exit gate switches for a time based on the number of tokens in your possession.', '', '["Belongs to a Killer", "Starts with ''N'' · 3 words", "Used by The Trickster"]'::jsonb, 'medium'),
  ('dbd', 'survivors', 'icon', 'Adam Francis', '', 'https://assets.deadbydaylight.com/S14_Adam_Francis_5fbf921d02.png', '["A Survivor", "Name has 2 words · starts with ''A''", "One of their perks is Diversion"]'::jsonb, 'medium'),
  ('dbd', 'perks', 'explain', 'Open-Handed', 'Increase the range of all aura-reading abilities, providing a wider picture of your surroundings.', '', '["Belongs to a Survivor", "Starts with ''O'' · 1 word", "Used by Ace Visconti"]'::jsonb, 'hard'),
  ('dbd', 'survivors', 'icon', 'Vee Boonyasak', '', 'https://assets.deadbydaylight.com/S49_Vee_Boonyasak_22abc69c8e.png', '["A Survivor", "Name has 2 words · starts with ''V''", "One of their perks is Ghost Notes"]'::jsonb, 'hard'),
  ('dbd', 'perks', 'icon', 'Terminus', '', 'https://deadbydaylight.com/static/91d625bbb103e63169c951ecd3eccfd5/5cdd8/AM_3607_DBD_CH_25_Perk_Icons_WEB_WESKER_Terminus_7d8241a249.png', '["Belongs to a Killer", "Starts with ''T'' · 1 word", "Used by The Mastermind"]'::jsonb, 'hard'),
  ('dbd', 'perks', 'icon', 'Stake out', '', 'https://deadbydaylight.com/static/286747e4c62e2ab7305ec9d3b67b20c6/388f3/david_tapp_stake_out_e10982c89d.png', '["Belongs to a Survivor", "Starts with ''S'' · 2 words", "Used by Detective David Tapp"]'::jsonb, 'hard'),
  ('dbd', 'perks', 'explain', 'Reassurance', 'Your presence calms those in The Entity’s clutches. While next to a Hooked Survivor, you can activate this Perk to pause their Struggle progression for a duration. Their Struggle Skill Checks also pause during this time.', '', '["Belongs to a Survivor", "Starts with ''R'' · 1 word", "Used by Rebecca Chambers"]'::jsonb, 'easy'),
  ('dbd', 'perks', 'icon', 'For The People', '', 'https://deadbydaylight.com/static/7b277005734ae48d9e1cc5698213738c/388f3/zarina_for_the_people_96d194cd5b.png', '["Belongs to a Survivor", "Starts with ''F'' · 3 words", "Used by Zarina Kassir"]'::jsonb, 'easy'),
  ('dbd', 'survivors', 'icon', 'Renato Lyra', '', 'https://assets.deadbydaylight.com/S36_Renato_Lyra_57d7806767.png', '["A Survivor", "Name has 2 words · starts with ''R''", "One of their perks is Background Player"]'::jsonb, 'easy'),
  ('dbd', 'perks', 'explain', 'Pharmacy', 'You have a knack for finding medicine. Unlock chests at a high speed, with the first Chest guaranteeing a powerful Med-kit.', '', '["Belongs to a Survivor", "Starts with ''P'' · 1 word", "Used by Quentin Smith"]'::jsonb, 'medium')
) as v (game, mode, type, answer, description, image_url, hints, difficulty);
