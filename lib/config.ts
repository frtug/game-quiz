export type GameStatus = "live" | "soon";
export type Difficulty = "easy" | "medium" | "hard";
export type QuestionKind = "icon" | "explain" | "question";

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
  {
    id: "re",
    name: "Resident Evil",
    short: "RE",
    status: "live",
    accent: "#15803d",
    desc: "Characters, places, creatures, items and games.",
    modes: [
      { id: "characters", label: "Characters", noun: "character" },
      { id: "places", label: "Places", noun: "place" },
      { id: "creatures", label: "Creatures", noun: "creature" },
      { id: "items", label: "Items", noun: "item" },
      { id: "games", label: "Games and years", noun: "game" },
      { id: "lore", label: "Lore", noun: "fact" },
    ],
  },
  {
    id: "pubg",
    name: "PUBG: Battlegrounds",
    short: "PUBG",
    status: "live",
    accent: "#a16207",
    desc: "Maps, weapons, gear, vehicles and gameplay.",
    modes: [
      { id: "maps", label: "Maps", noun: "map" },
      { id: "weapons", label: "Weapons", noun: "weapon" },
      { id: "gear", label: "Gear and items", noun: "item" },
      { id: "vehicles", label: "Vehicles", noun: "vehicle" },
      { id: "gameplay", label: "Gameplay", noun: "rule" },
      { id: "history", label: "History and esports", noun: "fact" },
    ],
  },
  {
    id: "gta5",
    name: "Grand Theft Auto V",
    short: "GTA V",
    status: "live",
    accent: "#0369a1",
    desc: "Characters, Los Santos locations, heists and GTA Online.",
    modes: [
      { id: "characters", label: "Characters", noun: "character" },
      { id: "places", label: "Places", noun: "place" },
      { id: "heists", label: "Heists", noun: "heist" },
      { id: "vehicles", label: "Vehicles", noun: "vehicle" },
      { id: "online", label: "GTA Online", noun: "fact" },
      { id: "history", label: "Release and history", noun: "fact" },
    ],
  },
  {
    id: "gta6",
    name: "Grand Theft Auto VI",
    short: "GTA VI",
    status: "live",
    accent: "#7c3aed",
    desc: "Announced characters, places and facts. Release status is checked before each run.",
    modes: [
      { id: "characters", label: "Characters", noun: "character" },
      { id: "places", label: "Places", noun: "place" },
      { id: "announcements", label: "Announcements", noun: "fact" },
    ],
  },
  {
    id: "lol",
    name: "League of Legends",
    short: "LoL",
    status: "live",
    accent: "#0e7490",
    desc: "Champions, places, objectives and esports.",
    modes: [
      { id: "champions", label: "Champions", noun: "champion" },
      { id: "places", label: "Places and regions", noun: "place" },
      { id: "gameplay", label: "Gameplay and objectives", noun: "fact" },
      { id: "esports", label: "Esports and history", noun: "fact" },
    ],
  },
  {
    id: "cs2",
    name: "Counter-Strike 2",
    short: "CS2",
    status: "live",
    accent: "#ca8a04",
    desc: "Maps, weapons, rules and esports history.",
    modes: [
      { id: "maps", label: "Maps", noun: "map" },
      { id: "weapons", label: "Weapons", noun: "weapon" },
      { id: "gameplay", label: "Gameplay and rules", noun: "rule" },
      { id: "history", label: "History and esports", noun: "fact" },
    ],
  },
  {
    id: "wow",
    name: "World of Warcraft",
    short: "WoW",
    status: "live",
    accent: "#1d4ed8",
    desc: "Characters, places, factions and expansions.",
    modes: [
      { id: "characters", label: "Characters", noun: "character" },
      { id: "places", label: "Places", noun: "place" },
      { id: "factions", label: "Factions and races", noun: "faction" },
      { id: "history", label: "History and expansions", noun: "fact" },
    ],
  },
  {
    id: "valorant",
    name: "VALORANT",
    short: "VALORANT",
    status: "live",
    accent: "#dc2626",
    desc: "Agents, maps, gameplay and esports.",
    modes: [
      { id: "agents", label: "Agents", noun: "agent" },
      { id: "maps", label: "Maps", noun: "map" },
      { id: "gameplay", label: "Gameplay", noun: "rule" },
      { id: "esports", label: "Esports and history", noun: "fact" },
    ],
  },
  {
    id: "minecraft",
    name: "Minecraft",
    short: "Minecraft",
    status: "live",
    accent: "#4d7c0f",
    desc: "Blocks, mobs, dimensions and creators.",
    modes: [
      { id: "basics", label: "Basics and crafting", noun: "block" },
      { id: "mobs", label: "Mobs", noun: "mob" },
      { id: "dimensions", label: "Dimensions and places", noun: "place" },
      { id: "history", label: "History and creators", noun: "fact" },
    ],
  },
  {
    id: "poe2",
    name: "Path of Exile 2",
    short: "PoE 2",
    status: "live",
    accent: "#92400e",
    desc: "Classes, currency, places and the developer.",
    modes: [
      { id: "classes", label: "Classes", noun: "class" },
      { id: "currency", label: "Currency and items", noun: "item" },
      { id: "places", label: "Places and bosses", noun: "place" },
      { id: "history", label: "History and developer", noun: "fact" },
    ],
  },
  {
    id: "mlbb",
    name: "Mobile Legends: Bang Bang",
    short: "MLBB",
    status: "live",
    accent: "#2563eb",
    desc: "Heroes, maps, gameplay and esports.",
    modes: [
      { id: "heroes", label: "Heroes", noun: "hero" },
      { id: "maps", label: "Maps and objectives", noun: "objective" },
      { id: "gameplay", label: "Gameplay", noun: "rule" },
      { id: "history", label: "History and esports", noun: "fact" },
    ],
  },
  {
    id: "freefire",
    name: "Free Fire",
    short: "Free Fire",
    status: "live",
    accent: "#f97316",
    desc: "Characters, weapons, maps and the publisher.",
    modes: [
      { id: "characters", label: "Characters", noun: "character" },
      { id: "weapons", label: "Weapons", noun: "weapon" },
      { id: "maps", label: "Maps and modes", noun: "map" },
      { id: "history", label: "History and publisher", noun: "fact" },
    ],
  },
  {
    id: "fortnite",
    name: "Fortnite",
    short: "Fortnite",
    status: "live",
    accent: "#7c3aed",
    desc: "Battle royale, items, islands and the company.",
    modes: [
      { id: "battle", label: "Battle royale", noun: "match" },
      { id: "places", label: "Places and islands", noun: "place" },
      { id: "items", label: "Items and building", noun: "item" },
      { id: "history", label: "History and company", noun: "fact" },
    ],
  },
  {
    id: "dota2",
    name: "Dota 2",
    short: "Dota 2",
    status: "live",
    accent: "#991b1b",
    desc: "Heroes, objectives and esports history.",
    modes: [
      { id: "heroes", label: "Heroes", noun: "hero" },
      { id: "gameplay", label: "Gameplay and objectives", noun: "fact" },
      { id: "history", label: "History and esports", noun: "fact" },
    ],
  },
  {
    id: "dragonquest",
    name: "Dragon Quest",
    short: "Dragon Quest",
    status: "live",
    accent: "#b45309",
    desc: "Monsters, places, creators and the series.",
    modes: [
      { id: "history", label: "History and creators", noun: "fact" },
      { id: "monsters", label: "Monsters", noun: "monster" },
      { id: "places", label: "Places", noun: "place" },
      { id: "games", label: "Games in the series", noun: "game" },
    ],
  },
  { id: "apex", name: "Apex Legends", short: "APEX", status: "soon", accent: "#c2410c", desc: "Legends, weapons, abilities and maps.", modes: [] },
];

// The two question formats. The prompt is built from the mode's noun, e.g. "perk" or "killer".
// "question" is a written question: its text is the prompt, and the answer is revealed as usual.
export const QUESTION_KINDS: Record<QuestionKind, { label: string; prompt: (noun: string, text?: string) => string }> = {
  icon: { label: "Identify by picture", prompt: (n) => `Which ${n} is shown in this picture?` },
  explain: { label: "Guess from description", prompt: (n) => `Which ${n} matches this description?` },
  question: { label: "Answer a question", prompt: (_n, text) => text ?? "" },
};

export const DIFFICULTIES: { id: Difficulty; label: string }[] = [
  { id: "easy", label: "Easy" },
  { id: "medium", label: "Medium" },
  { id: "hard", label: "Hard" },
];

// Hints unlock automatically at a share of the question time. With the defaults (40%, then every 20%)
// a 100s question unlocks at 40s, 60s and 80s; a 60s question at 24s, 36s and 48s.
export const HINT_SCHEDULE = { firstPct: 0.4, everyPct: 0.2 };

// When hint `index` (0-based) unlocks, in seconds, for a question of `seconds` length.
export function hintUnlockAt(index: number, seconds: number): number {
  return seconds * (HINT_SCHEDULE.firstPct + index * HINT_SCHEDULE.everyPct);
}

export const QUIZ_DEFAULTS = {
  seconds: 100, // time before the answer is auto-revealed
  shuffle: true,
};

export function getLiveGame(id: string | undefined): Game | undefined {
  return GAMES.find((g) => g.id === id && g.status === "live");
}
