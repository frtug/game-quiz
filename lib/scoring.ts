// Auric coins for chat answers. Everyone who gets a question right wins the full amount, once per question.
// Each wrong answer sent before that costs coins. A person's total never drops below zero.
export const COINS_CORRECT = 1000;
export const COINS_WRONG = -250;

// 1000 → "1,000"; with sign: "+1,000" and "−250".
export const formatCoins = (n: number) => n.toLocaleString("en-US");
export const signedCoins = (n: number) => (n < 0 ? "−" : "+") + formatCoins(Math.abs(n));

// Words of a text in lower case, accents removed, punctuation and spaces dropped.
// "Leon S. Kennedy" → ["leon", "s", "kennedy"]; "Pokémon" → ["pokemon"].
const words = (s: string) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

// Letters and digits only, so "Leon S. Kennedy" and "leon s kennedy" match.
export const normalizeAnswer = (s: string) => words(s).join("");

// Words that say nothing about the answer: "Iron Will Perk Icon" and "is it iron will" both mean "iron will".
const FILLER = new Set(["perk", "perks", "icon", "the", "a", "an", "and", "is", "it", "its"]);
const keyWords = (s: string) => {
  const all = words(s);
  const kept = all.filter((w) => !FILLER.has(w));
  return kept.length ? kept : all;
};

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
// "iron will" matches "Iron Will Perk Icon" exactly, because filler words are ignored on both sides.
export function matchDistance(guess: string, answer: string): number | null {
  const g = keyWords(guess).join("");
  const target = keyWords(answer).join("");
  if (!g || !target) return null;
  let best: number | null = null;
  const consider = (t: string) => {
    const d = editDistance(g, t);
    if (d <= allowedTypos(t.length) && (best === null || d < best)) best = d;
  };
  consider(target);
  for (const w of keyWords(answer)) if (w.length >= 5) consider(w);
  return best;
}

export function isCorrectGuess(guess: string, answer: string): boolean {
  return matchDistance(guess, answer) !== null;
}

// Coins for each answer to one question, in the order they were sent: every wrong answer costs coins until the
// person gets it right, and nothing they send after that counts.
export function scoreRound<T extends { id: string; name: string; guess: string; viewer?: string }>(guesses: T[], answer: string): Map<string, number> {
  const coins = new Map<string, number>();
  const done = new Set<string>();
  for (const g of guesses) {
    // Two people can share a display name, so go by chat account when there is one.
    const who = g.viewer || g.name;
    if (done.has(who)) coins.set(g.id, 0);
    else if (isCorrectGuess(g.guess, answer)) {
      done.add(who);
      coins.set(g.id, COINS_CORRECT);
    } else coins.set(g.id, COINS_WRONG);
  }
  return coins;
}

// `coins` is null for answers from before Auric coins existed: a correct one counts as a full award.
export type ScoredAnswer = { name: string; roundId: string; createdAt: string; coins: number | null; viewer?: string };
export type ScoreRow = { name: string; coins: number; rounds: number; firstAt: string; viewer: string }; // viewer: latest chat account behind the name

// Totals per person, oldest answer first. One award per question, and a total never drops below zero.
export function leaderboard(answers: ScoredAnswer[]): ScoreRow[] {
  const byName = new Map<string, { coins: number; rounds: Set<string>; firstAt: string; viewer: string }>();
  for (const a of [...answers].sort((x, y) => (x.createdAt < y.createdAt ? -1 : x.createdAt > y.createdAt ? 1 : 0))) {
    const row = byName.get(a.name) ?? { coins: 0, rounds: new Set<string>(), firstAt: a.createdAt, viewer: "" };
    if (a.viewer) row.viewer = a.viewer;
    byName.set(a.name, row);
    const coins = a.coins ?? COINS_CORRECT;
    if (coins > 0) {
      if (row.rounds.has(a.roundId)) continue;
      row.rounds.add(a.roundId);
    }
    row.coins = Math.max(0, row.coins + coins);
  }
  return [...byName.entries()]
    .map(([name, r]) => ({ name, coins: r.coins, rounds: r.rounds.size, firstAt: r.firstAt, viewer: r.viewer }))
    .filter((r) => r.coins > 0)
    .sort((a, b) => b.coins - a.coins || (a.firstAt < b.firstAt ? -1 : a.firstAt > b.firstAt ? 1 : 0));
}
