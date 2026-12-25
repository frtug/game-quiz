// Points for chat answers. Every answer is read as a guess; only the first correct answer from each
// person in a question scores. Wrong answers cost nothing.
export const POINTS_PER_CORRECT = 10;

// Words of a text in lower case, accents removed, punctuation and spaces dropped.
// "Leon S. Kennedy" → ["leon", "s", "kennedy"]; "Pokémon" → ["pokemon"].
const words = (s: string) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

// Letters and digits only, so "Leon S. Kennedy" and "leon s kennedy" match.
export const normalizeAnswer = (s: string) => words(s).join("");

// Levenshtein distance: how many single-letter edits turn one string into the other.
export function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
    }
    prev = cur;
  }
  return prev[b.length];
}

// Typos allowed for an answer of this length: none for very short answers, so "ada" does not match "ana".
export const allowedTypos = (length: number) => (length <= 4 ? 0 : length <= 9 ? 1 : 2);

// Fuzzy match score: how many edits the guess is from the answer (0 is exact), or null when it does not match.
// Matches the whole answer with small typos, or any long word of the answer on its own (a surname, say).
// "Leon Kenedy" scores 1 against "Leon Kennedy"; "Kennedy" matches "Leon Kennedy"; "Leon" alone does not match.
export function matchDistance(guess: string, answer: string): number | null {
  const g = normalizeAnswer(guess);
  const target = normalizeAnswer(answer);
  if (!g || !target) return null;
  let best: number | null = null;
  const consider = (t: string) => {
    const d = editDistance(g, t);
    if (d <= allowedTypos(t.length) && (best === null || d < best)) best = d;
  };
  consider(target);
  for (const w of words(answer)) if (w.length >= 5) consider(w);
  return best;
}

export function isCorrectGuess(guess: string, answer: string): boolean {
  return matchDistance(guess, answer) !== null;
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
