// Points for chat answers. Every answer is read as a guess; only the first correct answer from each
// person in a question scores. Wrong answers cost nothing.
export const POINTS_PER_CORRECT = 10;

// Letters and digits only, so "Leon S. Kennedy" and "leon s kennedy" match.
export const normalizeAnswer = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

export function isCorrectGuess(guess: string, answer: string): boolean {
  const target = normalizeAnswer(answer);
  return target.length > 0 && normalizeAnswer(guess) === target;
}

export type CorrectAnswer = { name: string; roundId: string; createdAt: string };
export type ScoreRow = { name: string; points: number; rounds: number; firstAt: string };

// Totals per person: one score per question (round), so a repeated correct answer does not count twice.
export function leaderboard(correct: CorrectAnswer[]): ScoreRow[] {
  const byName = new Map<string, { rounds: Set<string>; firstAt: string }>();
  for (const a of correct) {
    const row = byName.get(a.name) ?? { rounds: new Set<string>(), firstAt: a.createdAt };
    row.rounds.add(a.roundId);
    if (a.createdAt < row.firstAt) row.firstAt = a.createdAt;
    byName.set(a.name, row);
  }
  return [...byName.entries()]
    .map(([name, r]) => ({ name, rounds: r.rounds.size, points: r.rounds.size * POINTS_PER_CORRECT, firstAt: r.firstAt }))
    .sort((a, b) => b.points - a.points || (a.firstAt < b.firstAt ? -1 : a.firstAt > b.firstAt ? 1 : 0));
}
