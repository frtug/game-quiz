-- Seed: 19 newer Dead by Daylight questions built from official Dead by Daylight news
-- (Chucky, Alan Wake, Vecna, Wesker, Alien chapters) and official character pages.
-- Run ONCE in the Supabase SQL Editor after supabase/schema.sql. Questions are owned by the
-- first user in Authentication > Users (same owner rule as seed-dbd-questions.sql).

insert into public.quiz_questions
  (owner_id, game, mode, type, answer, description, image_url, hints, difficulty)
select
  (select id from auth.users order by created_at limit 1),
  v.game, v.mode, v.type, v.answer, v.description, v.image_url, v.hints, v.difficulty
from (values
  ('dbd', 'perks', 'explain', 'Champion of Light', 'Champion of Light activates while you’re holding a Flashlight. When shining it, you move faster.', '', '["Belongs to a Survivor", "Starts with ''C'' · 3 words", "Used by Alan Wake"]'::jsonb, 'easy'),
  ('dbd', 'perks', 'explain', 'Deadline', 'While injured, Skill Checks appear more frequently while Repairing and Healing. The penalty for missing Skill Checks is significantly reduced.', '', '["Belongs to a Survivor", "Starts with ''D'' · 1 word", "Used by Alan Wake"]'::jsonb, 'medium'),
  ('dbd', 'perks', 'explain', 'Light-Footed', 'When you’re healthy, your running footsteps are silent.', '', '["Belongs to a Survivor", "Starts with ''L'' · 2 words", "Used by Ellen Ripley"]'::jsonb, 'easy'),
  ('dbd', 'perks', 'explain', 'Chemical Trap', 'After Repairing a Generator for a duration, gain the ability to install a temporary Trap on a dropped Pallet.', '', '["Belongs to a Survivor", "Starts with ''C'' · 2 words", "Used by Ellen Ripley"]'::jsonb, 'hard'),
  ('dbd', 'perks', 'explain', 'Weave Attunement', 'When a Survivor’s Item becomes depleted for the first time, it drops to the ground.', '', '["Belongs to a Killer", "Starts with ''W'' · 2 words", "Used by Vecna"]'::jsonb, 'hard'),
  ('dbd', 'perks', 'explain', 'Languid Touch', 'When a Survivor scares a Crow inside your Terror Radius, they become Exhausted for a brief duration.', '', '["Belongs to a Killer", "Starts with ''L'' · 2 words", "Used by Vecna"]'::jsonb, 'medium'),
  ('dbd', 'perks', 'explain', 'Dark Arrogance', 'You are Blinded and Stunned for longer, but you gain faster Vault Speed.', '', '["Belongs to a Killer", "Starts with ''D'' · 2 words", "Used by Vecna"]'::jsonb, 'medium'),
  ('dbd', 'perks', 'explain', 'Awakened Awareness', 'When carrying Survivors, the Auras of all Survivors in your Terror Radius will be revealed.', '', '["Belongs to a Killer", "Starts with ''A'' · 2 words", "Used by The Mastermind"]'::jsonb, 'medium'),
  ('dbd', 'perks', 'explain', 'Superior Anatomy', 'After a Survivor performs a fast vault in your immediate vicinity, your next vault gains a significant speed boost.', '', '["Belongs to a Killer", "Starts with ''S'' · 2 words", "Used by The Mastermind"]'::jsonb, 'hard'),
  ('dbd', 'perks', 'explain', 'Laughingstock', 'Survivors within 12m of a completed Generator gain Exhausted and Oblivious, which temporarily lingers after they leave this range.', '', '["Belongs to a Killer", "Starts with ''L'' · 1 word", "Used by Terrifier"]'::jsonb, 'hard'),
  ('dbd', 'perks', 'explain', 'Kill Spree', 'When all remaining Survivors have 2 Hook States and all Generators are completed, you can kill Survivors.', '', '["Belongs to a Killer", "Starts with ''K'' · 2 words", "Used by Terrifier"]'::jsonb, 'hard'),
  ('dbd', 'perks', 'explain', 'Rapid Brutality', 'You can no longer gain Bloodlust. Instead, gain a temporary boost of speed every time you hit a Survivor with a Basic Attack.', '', '["Belongs to a Killer", "Starts with ''R'' · 2 words", "Used by The Xenomorph"]'::jsonb, 'medium'),
  ('dbd', 'perks', 'explain', 'Alien Instinct', 'When you Hook a Survivor, the Aura of the furthest Survivor will be revealed to you for a brief duration.', '', '["Belongs to a Killer", "Starts with ''A'' · 2 words", "Used by The Xenomorph"]'::jsonb, 'hard'),
  ('dbd', 'killers', 'explain', 'Chucky', 'The Good Guy doll. The first Killer to use a third-person camera, added in the Chucky Chapter.', '', '["A Killer", "Starts with ''C'' · 1 word", "His Power is called Scamper"]'::jsonb, 'easy'),
  ('dbd', 'killers', 'explain', 'The Mastermind', 'Uses the Power Virulent Bound, which chains up to two dash Attacks and seizes a Survivor on impact.', '', '["A Killer", "Starts with ''T'' · 2 words", "One of his perks is Terminus"]'::jsonb, 'medium'),
  ('dbd', 'survivors', 'icon', 'Alan Wake', '', 'https://assets.deadbydaylight.com/S40_Allan_Wake_a9661bc18e.png', '["A Survivor", "Name has 2 words · starts with ''A''", "One of their perks is Champion of Light"]'::jsonb, 'medium'),
  ('dbd', 'survivors', 'icon', 'Ellen Ripley', '', 'https://assets.deadbydaylight.com/S39_Ellen_Ripley_443456805d.png', '["A Survivor", "Name has 2 words · starts with ''E''", "One of their perks is Lucky Star"]'::jsonb, 'easy'),
  ('dbd', 'killers', 'icon', 'The Lich - Vecna', '', 'https://assets.deadbydaylight.com/K36_Vecna_90bc7fcfc2.png', '["A Killer", "Name has 3 words · starts with ''T''", "One of their perks is Languid Touch"]'::jsonb, 'medium'),
  ('dbd', 'killers', 'icon', 'The Ghost Face', '', 'https://assets.deadbydaylight.com/K16_The_Ghostface_979facf1dc.png', '["A Killer", "Name has 3 words · starts with ''T''", "One of their perks is Furtive Chase"]'::jsonb, 'easy')
) as v (game, mode, type, answer, description, image_url, hints, difficulty);
