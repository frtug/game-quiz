-- Auric coins. Run once in the Supabase SQL Editor. Safe to re-run, and it deletes nothing.
--  * Adds a coins column to chat answers: +1000 for a correct answer, -250 for a wrong one, empty until scored.
--  * Viewers can still send answers, but can no longer send one already marked correct or carrying coins.

alter table public.quiz_guesses add column if not exists coins integer;

drop policy if exists "guesses_insert_public" on public.quiz_guesses;
create policy "guesses_insert_public" on public.quiz_guesses
  for insert with check (correct = false and coins is null);
