export type GameStatus = "live" | "soon";
export type Difficulty = "easy" | "medium" | "hard";
export type QuestionKind = "icon" | "explain";

export type GameMode = { id: string; label: string; noun: string };

export type Game = {
  id: string;
  name: string;
  short: string;
  status: GameStatus;
  accent: string;
  desc: string;
  modes: GameMode[];
};

export const GAMES: Game[] = [
  {
    id: "dbd",
    name: "Dead by Daylight",
    short: "DBD",
    status: "live",
    accent: "#b91c1c",
    desc: "Perks, killers, survivors and maps.",
    modes: [
      { id: "perks", label: "Perks", noun: "perk" },
      { id: "killers", label: "Killers", noun: "killer" },
      { id: "survivors", label: "Survivors", noun: "survivor" },
      { id: "maps", label: "Maps", noun: "map" },
    ],
  },
  { id: "pubg", name: "PUBG: Battlegrounds", short: "PUBG", status: "soon", accent: "#a16207", desc: "Weapons, vehicles, maps and mechanics.", modes: [] },
  { id: "re", name: "Resident Evil", short: "RE", status: "soon", accent: "#15803d", desc: "Characters, locations, items and lore.", modes: [] },
  { id: "apex", name: "Apex Legends", short: "APEX", status: "soon", accent: "#c2410c", desc: "Legends, weapons, abilities and maps.", modes: [] },
];

// The two question formats. The prompt is built from the mode's noun, e.g. "perk" or "killer".
export const QUESTION_KINDS: Record<QuestionKind, { label: string; prompt: (noun: string) => string }> = {
  icon: { label: "Identify by picture", prompt: (n) => `Which ${n} is shown in this picture?` },
  explain: { label: "Guess from description", prompt: (n) => `Which ${n} matches this description?` },
};

export const DIFFICULTIES: { id: Difficulty; label: string }[] = [
  { id: "easy", label: "Easy" },
  { id: "medium", label: "Medium" },
  { id: "hard", label: "Hard" },
];

// Hints unlock automatically: the first at 40s, then one every 20s (40s, 60s, 80s).
export const HINT_SCHEDULE = { firstAt: 40, every: 20 };

export const QUIZ_DEFAULTS = {
  seconds: 100, // time before the answer is auto-revealed
  shuffle: true,
};

export function getLiveGame(id: string | undefined): Game | undefined {
  return GAMES.find((g) => g.id === id && g.status === "live");
}
