-- Seed: Dead by Daylight questions from the official site's current pages (2026):
-- the Jason, The Life Road, All-Kill: Comeback and Terrifier chapters, the NieR:Automata
-- Collection (Oct 6, 2026) and the 2027 Future update Deep Dive.
-- Run ONCE in the Supabase SQL Editor after supabase/schema.sql.

insert into public.quiz_questions
  (owner_id, game, mode, type, answer, description, image_url, hints, difficulty)
select
  (select id from auth.users order by created_at limit 1),
  v.game, v.mode, v.type, v.answer, v.description, v.image_url, v.hints, v.difficulty
from (values
  ('dbd', 'killers', 'explain', 'Jason', 'A Killer known as The Slasher. His Power is called Omnipresent Evil.', '', '["1 word","5 letters","J***n"]'::jsonb, 'easy'),
  ('dbd', 'killers', 'explain', 'The Legion', 'Gets a Very Rare Outfit inspired by Emil in the NieR:Automata Collection, which arrives on October 6, 2026.', '', '["1 word","6 letters","L****n"]'::jsonb, 'hard'),
  ('dbd', 'killers', 'explain', 'The Trickster', 'Stars in the All-Kill: Comeback chapter alongside the Survivors Yun-Jin Lee and Kwon Tae-Young.', '', '["1 word","9 letters","T*******r"]'::jsonb, 'medium'),
  ('dbd', 'survivors', 'explain', 'Shane Wiigwaas', 'A Survivor added in The Life Road chapter, with the perks Wide Open Throttle, Lend A Hand and Cross-Examination.', '', '["2 words","13 letters","S***e W******s"]'::jsonb, 'medium'),
  ('dbd', 'survivors', 'explain', 'Feng Min and Yui Kimura', 'The NieR:Automata Collection gives them Legendary Outfits: 2B for Feng Min and A2 for Yui Kimura.', '', '["5 words","19 letters","F**g M*n a*d Y*i K****a"]'::jsonb, 'hard'),
  ('dbd', 'maps', 'explain', 'Backwater Swamp', 'A highly requested Map being revisited in the 2027 Future update, alongside the Temple of Purgation.', '', '["2 words","14 letters","B*******r S***p"]'::jsonb, 'hard'),
  ('dbd', 'survivors', 'icon', 'Sienna Shaw', '', 'https://assets.deadbydaylight.com/S55_Sienna_Shaw_d0b3f231bb.png', '["2 words","10 letters","S****a S**w"]'::jsonb, 'easy'),
  ('dbd', 'survivors', 'icon', 'Yun-Jin Lee', '', 'https://assets.deadbydaylight.com/S25_Yun_Jin_Lee_f5725c2cfd.png', '["2 words","10 letters","Y*****n L*e"]'::jsonb, 'medium'),
  ('dbd', 'survivors', 'icon', 'Kwon Tae-Young', '', 'https://assets.deadbydaylight.com/S52_Kwon_Tae_Young_1_5f21f20785.png', '["2 words","13 letters","K**n T*******g"]'::jsonb, 'medium'),
  ('dbd', 'killers', 'icon', 'The Trickster', '', 'https://assets.deadbydaylight.com/K23_The_Trickster_a939f1e8d1.png', '["1 word","9 letters","T*******r"]'::jsonb, 'medium')
) as v (game, mode, type, answer, description, image_url, hints, difficulty);
