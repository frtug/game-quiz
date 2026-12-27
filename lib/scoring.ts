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

// Words that say nothing about the answer, dropped on both sides: "Iron Will Perk Icon" and "is it iron will" both mean "iron will".
const FILLER = new Set("perk perks icon the a an and is it its i im think thinks maybe probably guess answer ans my be this thats".split(" "));
// Extra words a viewer may add. Any other extra word makes the answer wrong, so nobody can list several answers at once.
const EXTRA = new Set("mob killer survivor character map weapon gun item vehicle car game company studio year in from please pls lol bro sure definitely called named".split(" "));
// Words shared by many answers: "resident evil" alone is not "Resident Evil Village".
const GENERIC = new Set("resident evil grand theft auto level battle games remake online dragon quest warcraft world lord lady president".split(" "));
const SHORT_FORMS: Record<string, string> = { gta: "grand theft auto", re: "resident evil", lvl: "level", ps: "playstation", smg: "submachine gun", ar: "assault rifle", dq: "dragon quest" };
const ROMAN: Record<string, string> = { ii: "2", iii: "3", iv: "4", v: "5", vi: "6", vii: "7", viii: "8", ix: "9", xi: "11", xii: "12" };
const NUMBER_WORDS: Record<string, string> = Object.fromEntries(
  "one two three four five six seven eight nine ten eleven twelve thirteen".split(" ").map((w, i) => [w, String(i + 1)])
);

// Edits that turn one string into the other: a letter added, removed or changed, or two neighbours swapped.
export function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  let before: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cur[j] = Math.min(cur[j], before[j - 2] + 1);
    }
    before = prev;
    prev = cur;
  }
  return prev[b.length];
}

// Typos allowed for an answer of this length: none for very short answers, so "ada" does not match "ana".
export const allowedTypos = (length: number) => (length <= 4 ? 0 : length <= 8 ? 1 : length <= 12 ? 2 : 3);

// Same word, give or take typos. A four-letter word may miss, repeat or swap a letter ("jet" is Jett), but not change one ("wood" is not "wool").
function sameWord(guess: string, target: string): boolean {
  const d = editDistance(guess, target);
  if (d <= allowedTypos(target.length)) return true;
  if (target.length !== 4 || d !== 1 || guess[0] !== target[0]) return false;
  return guess.length !== 4 || [...guess].sort().join("") === [...target].sort().join("");
}

// A text as its digits and its meaningful words: "GTA V" → "5" and grand, theft, auto. "Kar98k" → "98" and kar, k.
function parts(text: string, numberWords: boolean): { digits: string; words: string[] } {
  const split = words(text).flatMap((w) => w.replace(/^(\d+)(st|nd|rd|th)$/, "$1").match(/\d+|[a-z]+/g) ?? []);
  const plain = split
    // "v" is only a five at the end: "gta v", but not "v bucks".
    .map((w, i) => (i > 0 && (w !== "v" || i === split.length - 1) && ROMAN[w]) || (numberWords && Object.hasOwn(NUMBER_WORDS, w) && NUMBER_WORDS[w]) || w)
    .flatMap((w) => (Object.hasOwn(SHORT_FORMS, w) && (split.length > 1 || w.length > 2) ? SHORT_FORMS[w].split(" ") : w));
  const letters = plain.filter((w) => !/\d/.test(w));
  const kept = letters.filter((w) => !FILLER.has(w));
  return { digits: plain.filter((w) => /\d/.test(w)).join(""), words: kept.length ? kept : letters };
}

// First letters of an answer of three or more words: "Raccoon Police Department" → "rpd".
function isInitials(guess: string, answer: string): boolean {
  const all = words(answer);
  const kept = all.filter((w) => !FILLER.has(w));
  return guess.length >= 3 && [all, kept].some((list) => list.length >= 3 && list.map((w) => w[0]).join("") === guess);
}

function matches(guess: string, answer: string, person: boolean, numberWords: boolean): boolean {
  const g = parts(guess, numberWords);
  const t = parts(answer, numberWords);
  // Numbers are never typos: Resident Evil 5 is not Resident Evil 4, and 2013 is not 2014.
  if (g.digits !== t.digits) return false;
  if (!t.words.length) return g.words.length <= 3; // "13 rounds" for 13

  const target = t.words.join("");
  const typed = g.words.join("");
  if (typed && editDistance(typed, target) <= allowedTypos(target.length)) return true;

  // Pair each word typed with a word of the answer, in any order.
  const left = [...t.words];
  const found: string[] = [];
  for (let i = 0; i < g.words.length; i++) {
    const w = g.words[i];
    let at = left.indexOf(w);
    if (at < 0) at = left.findIndex((x) => sameWord(w, x));
    if (at >= 0) found.push(...left.splice(at, 1));
    else if (g.words[i + 1] && (at = left.indexOf(w + g.words[i + 1])) >= 0) {
      found.push(...left.splice(at, 1)); // "leather face" for Leatherface
      i++;
    } else if (!EXTRA.has(w)) return false;
  }
  // With the number right, words like "level" and one-letter or two-letter model names may be left out: "3" for "Level 3".
  if (left.every((w) => t.digits && (GENERIC.has(w) || w.length <= 2))) return true;
  const telling = found.filter((w) => !GENERIC.has(w));
  if (person && telling.some((w) => w.length >= 3)) return true; // a first name or surname
  // One long word is enough, unless it is only a small piece of a long answer.
  const share = found.join("").length / target.length;
  return (telling.some((w) => w.length >= 5) && share >= 0.3) || (telling.length > 0 && share >= 0.6);
}

// Whether a chat answer is right. Forgives typos, swapped letters, word order, extra words like "i think its", short forms
// ("gta 5", "rpd") and numbers written another way ("dust 2" for "Dust II", "five" for "5").
// person: the answer is somebody's name, so a first name alone is enough.
export function isCorrectGuess(guess: string, answer: string, person = false): boolean {
  const typed = normalizeAnswer(guess);
  if (!typed) return false;
  if (typed === normalizeAnswer(answer) || isInitials(typed, answer)) return true;
  const onePerson = person && !/,|&|\band\b/i.test(answer);
  // "The Cannibal – Leatherface" and "Resident Evil 3: Nemesis" can be answered with either half.
  const halves = answer.split(/\s[–—-]\s|:\s/).filter((h) => normalizeAnswer(h).length >= 5 && (/\d/.test(h) || parts(h, false).words.some((w) => !GENERIC.has(w))));
  return [answer, ...(halves.length > 1 ? halves : [])].some((a) => matches(guess, a, onePerson, false) || matches(guess, a, onePerson, true));
}

// How far a right answer is from the full answer (0 is exact), or null when it is wrong. Orders the answers on the overlay.
export function matchDistance(guess: string, answer: string, person = false): number | null {
  return isCorrectGuess(guess, answer, person) ? editDistance(normalizeAnswer(guess), normalizeAnswer(answer)) : null;
}

// Question groups whose answers are people or characters.
export const isPersonMode = (mode: string) => ["characters", "survivors", "killers"].includes(mode);

// Coins for each answer to one question, in the order they were sent: every wrong answer costs coins until the
// person gets it right, and nothing they send after that counts.
export function scoreRound<T extends { id: string; name: string; guess: string; viewer?: string }>(guesses: T[], answer: string, person = false): Map<string, number> {
  const coins = new Map<string, number>();
  const done = new Set<string>();
  for (const g of guesses) {
    // Two people can share a display name, so go by chat account when there is one.
    const who = g.viewer || g.name;
    if (done.has(who)) coins.set(g.id, 0);
    else if (isCorrectGuess(g.guess, answer, person)) {
      done.add(who);
      coins.set(g.id, COINS_CORRECT);
    } else coins.set(g.id, COINS_WRONG);
  }
  return coins;
}

// `coins` is null for answers from before Auric coins existed: a correct one counts as a full award.
export type ScoredAnswer = { name: string; roundId: string; createdAt: string; coins: number | null };
export type ScoreRow = { name: string; coins: number; best: number; rounds: number; firstAt: string }; // best: the highest total they ever reached

// Totals per person, oldest answer first. One award per question, and a total never drops below zero.
export function leaderboard(answers: ScoredAnswer[]): ScoreRow[] {
  const byName = new Map<string, { coins: number; best: number; rounds: Set<string>; firstAt: string }>();
  for (const a of [...answers].sort((x, y) => (x.createdAt < y.createdAt ? -1 : x.createdAt > y.createdAt ? 1 : 0))) {
    const row = byName.get(a.name) ?? { coins: 0, best: 0, rounds: new Set<string>(), firstAt: a.createdAt };
    byName.set(a.name, row);
    const coins = a.coins ?? COINS_CORRECT;
    if (coins > 0) {
      if (row.rounds.has(a.roundId)) continue;
      row.rounds.add(a.roundId);
    }
    row.coins = Math.max(0, row.coins + coins);
    row.best = Math.max(row.best, row.coins);
  }
  return [...byName.entries()]
    .map(([name, r]) => ({ name, coins: r.coins, best: r.best, rounds: r.rounds.size, firstAt: r.firstAt }))
    .sort((a, b) => b.coins - a.coins || (a.firstAt < b.firstAt ? -1 : a.firstAt > b.firstAt ? 1 : 0));
}
