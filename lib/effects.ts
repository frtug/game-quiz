// Screen effects viewers can buy with !redeem. To add one, add an entry here: the Rewards page and the overlay pick it up.
// Use emojis from 2018 or older: Windows 10 shows newer ones as empty boxes.
//  storm: words pop up all over the screen
//  rain:  emojis fall from the top
//  rise:  emojis float up from the bottom
//  run:   emojis run across from right to left
//  spot:  covers one random 400x400 spot for 3 seconds, without the names
//  nuke:  a jet drops a bomb and the blast covers the whole screen for 2 seconds, question included
//  hero:  one big word with light beams, and a frame around the screen
export type ScreenEffect = {
  id: string; // saved with the shop item, so never change it
  name: string;
  emoji: string;
  price: number; // suggested price in Auric coins
  about: string;
  style: "storm" | "rain" | "rise" | "run" | "hero" | "spot" | "nuke";
  show: string[]; // the words or emojis
  colors: [string, string];
  sound: "sad" | "happy" | "low" | "nuke";
  says?: string; // shown after the viewer's name, instead of "redeemed ..."
};

export const EFFECTS: ScreenEffect[] = [
  { id: "noob", name: "Noob", emoji: "🤓", price: 500, about: "NOOB pops up all over the screen", style: "storm", show: ["NOOB", "noob", "N00B", "NOOB!", "noooob"], colors: ["#ff5a5a", "#ffd34d"], sound: "sad" },
  { id: "lol", name: "LOL", emoji: "😂", price: 500, about: "LOL pops up all over the screen", style: "storm", show: ["LOL", "lol", "LMAO", "HAHA", "lol!"], colors: ["#ffd34d", "#ffffff"], sound: "happy" },
  { id: "ez", name: "EZ", emoji: "😏", price: 500, about: "EZ pops up all over the screen", style: "storm", show: ["EZ", "ez", "2 EZ", "EZ!", "ez pz"], colors: ["#7dffb0", "#ffffff"], sound: "happy" },
  { id: "clown", name: "Clown", emoji: "🤡", price: 750, about: "Clowns rain from the top", style: "rain", show: ["🤡", "🎪", "🤡", "🎈"], colors: ["#ff5a5a", "#ffffff"], sound: "sad" },
  { id: "love", name: "Love", emoji: "❤️", price: 750, about: "Hearts rain from the top", style: "rain", show: ["❤️", "💖", "💜", "😍"], colors: ["#ff7ab8", "#ffffff"], sound: "happy" },
  { id: "cry", name: "Cry", emoji: "😭", price: 750, about: "Tears rain from the top", style: "rain", show: ["😭", "💧", "😢", "💧"], colors: ["#6cc8ff", "#ffffff"], sound: "sad" },
  { id: "snow", name: "Snow", emoji: "❄️", price: 750, about: "Snow falls from the top", style: "rain", show: ["❄️", "⛄", "❄️", "🌨️"], colors: ["#bfe9ff", "#ffffff"], sound: "happy" },
  { id: "gg", name: "GG", emoji: "🤝", price: 1000, about: "A big GG with light beams", style: "hero", show: ["GG"], colors: ["#7dffb0", "#22b8ff"], sound: "happy" },
  { id: "blur", name: "Blur", emoji: "🌫️", price: 1000, about: "A frosted glass pane covers a random spot for 3 seconds", style: "spot", show: [], colors: ["#8d93a3", "#ffffff"], sound: "low" },
  { id: "skill", name: "Skill Issue", emoji: "🤷", price: 1000, about: "SKILL ISSUE pops up all over the screen", style: "storm", show: ["SKILL ISSUE", "skill issue", "SKILL ISSUE!", "get good"], colors: ["#ff8a3d", "#ffffff"], sound: "sad" },
  { id: "party", name: "Party", emoji: "🎉", price: 1000, about: "Confetti and party faces rain from the top", style: "rain", show: ["🎉", "🎊", "🎈", "🎁"], colors: ["#ff7ab8", "#ffd34d"], sound: "happy" },
  { id: "fire", name: "Fire", emoji: "🔥", price: 1000, about: "Flames rise from the bottom", style: "rise", show: ["🔥", "🔥", "💥", "🔥"], colors: ["#ff7a1a", "#ffd34d"], sound: "happy" },
  { id: "ghost", name: "Ghost", emoji: "👻", price: 1000, about: "Ghosts float up from the bottom", style: "rise", show: ["👻", "👻", "🎃", "🦇"], colors: ["#d9ccff", "#ffffff"], sound: "low" },
  { id: "cats", name: "Cats", emoji: "🐱", price: 1000, about: "Cats run across the screen", style: "run", show: ["🐈", "🐈", "🐁", "🐈"], colors: ["#ffb347", "#ffffff"], sound: "happy" },
  { id: "rich", name: "Rich", emoji: "🤑", price: 1500, about: "Money rains from the top", style: "rain", show: ["💸", "💰", "💎", "💵"], colors: ["#ffd34d", "#ffffff"], sound: "happy" },
  { id: "rip", name: "RIP", emoji: "💀", price: 1500, about: "A big R.I.P. with a dark frame", style: "hero", show: ["R.I.P."], colors: ["#e6e9f2", "#7d859c"], sound: "low" },
  { id: "zombies", name: "Zombies", emoji: "🧟", price: 1500, about: "Zombies chase people across the screen", style: "run", show: ["🧟", "🏃", "🧟", "🧟"], colors: ["#9be564", "#ffffff"], sound: "low" },
  { id: "clutch", name: "Clutch", emoji: "💪", price: 2000, about: "A big CLUTCH with light beams", style: "hero", show: ["CLUTCH"], colors: ["#ffd9a0", "#ff5a2a"], sound: "happy" },
  { id: "victory", name: "Victory", emoji: "🏆", price: 2500, about: "A big VICTORY with light beams", style: "hero", show: ["VICTORY"], colors: ["#d8ffb0", "#35c759"], sound: "happy" },
  { id: "pro", name: "Pro", emoji: "😎", price: 3000, about: "A golden PRO with light beams and a glowing frame", style: "hero", show: ["PRO"], colors: ["#fff1a8", "#ffae00"], sound: "happy" },
  { id: "boss", name: "Boss", emoji: "😈", price: 3000, about: "A big BOSS with a purple frame", style: "hero", show: ["BOSS"], colors: ["#f0c2ff", "#a83dff"], sound: "low" },
  { id: "bomb", name: "Bomb", emoji: "💣", price: 3000, about: "A fighter jet nukes the whole screen for 2 seconds", style: "nuke", show: [], colors: ["#ffd34d", "#ff5a2a"], sound: "nuke", says: "is nuking your screen!" },
];

export const findEffect = (id: string | undefined) => EFFECTS.find((e) => e.id === id);

// An item called "Noob" plays the Noob effect however it was added to the shop.
export const effectByName = (name: string) => EFFECTS.find((e) => e.name.toLowerCase() === name.trim().toLowerCase());
