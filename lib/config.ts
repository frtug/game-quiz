export type GameStatus = "live" | "soon";

export type Game = {
  id: string;
  name: string;
  short: string;
  status: GameStatus;
  accent: string;
  desc: string;
};

export type QuestionType = { id: string; label: string; prompt: string };
export type Difficulty = "easy" | "medium" | "hard";

export const GAMES: Game[] = [
  { id: "dbd", name: "Dead by Daylight", short: "DBD", status: "live", accent: "#b91c1c", desc: "Perks, killers, survivors and maps." },
  { id: "pubg", name: "PUBG: Battlegrounds", short: "PUBG", status: "soon", accent: "#a16207", desc: "Weapons, vehicles, maps and mechanics." },
  { id: "re", name: "Resident Evil", short: "RE", status: "soon", accent: "#15803d", desc: "Characters, locations, items and lore." },
  { id: "apex", name: "Apex Legends", short: "APEX", status: "soon", accent: "#c2410c", desc: "Legends, weapons, abilities and maps." },
];

// Question types per game. `prompt` is what the player reads above the question.
export const GAME_TYPES: Record<string, QuestionType[]> = {
  dbd: [
    { id: "icon", label: "Identify by icon", prompt: "Which perk is shown in this icon?" },
    { id: "explain", label: "Guess from explanation", prompt: "Which perk matches this explanation?" },
  ],
};

export const DIFFICULTIES: { id: Difficulty; label: string }[] = [
  { id: "easy", label: "Easy" },
  { id: "medium", label: "Medium" },
  { id: "hard", label: "Hard" },
];

export const QUIZ_DEFAULTS = {
  seconds: 100, // time before the answer is auto-revealed
  shuffle: true,
};

export function getLiveGame(id: string | undefined): Game | undefined {
  return GAMES.find((g) => g.id === id && g.status === "live");
}
