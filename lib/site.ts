import { GAMES } from "./config";
import { COINS_CORRECT, COINS_WRONG, formatCoins } from "./scoring";

// Production address. Set NEXT_PUBLIC_SITE_URL on Vercel (for example https://quizcast.example.com);
// without it, Vercel's production URL is used, and locally http://localhost:3000.
export function siteUrl(): string {
  const env = process.env.NEXT_PUBLIC_SITE_URL;
  if (env) return env.replace(/\/$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercel) return `https://${vercel}`;
  return "http://localhost:3000";
}

export const SITE = {
  name: "QuizCast",
  tagline: "Live quiz overlay for game streamers",
  description:
    "Free live quiz for Twitch and YouTube streamers. Viewers answer in chat, an OBS overlay shows the winners, and they earn coins, badges and rewards.",
  keywords: [
    "live quiz for streamers",
    "stream quiz overlay",
    "OBS quiz overlay",
    "Twitch quiz game",
    "chat quiz game",
    "YouTube live chat quiz",
    "Twitch chat trivia",
    "stream loyalty points",
    "viewer rewards for streamers",
    "chat leaderboard overlay",
    "interactive stream game",
    "Dead by Daylight quiz",
    "viewer guessing game",
  ],
  locale: "en_US",
};

const right = formatCoins(COINS_CORRECT);
const wrong = formatCoins(-COINS_WRONG);
const liveGames = GAMES.filter((g) => g.status === "live");
const soonGames = GAMES.filter((g) => g.status === "soon");

// What viewers can type. Shown on the home page and in llms.txt.
export const CHAT_COMMANDS: { command: string; does: string }[] = [
  { command: "!quiz <answer>", does: "Answers the current question. Small typos are accepted." },
  { command: "!coins", does: "Shows how many Auric coins the viewer can spend." },
  { command: "!shop", does: "Shows what the viewer can buy." },
  { command: "!redeem <item>", does: "Spends coins on an item from the streamer's shop." },
];

export const FEATURES = [
  "Live quiz with a timer and hints that unlock over time",
  "OBS overlay for the question, answer and winners",
  "Reads answers from Twitch and YouTube chat",
  "Auric coins for correct answers, with several winners per question",
  "Badges next to viewer names, reached automatically",
  "Rewards shop viewers buy from in chat",
  "Screen effects viewers trigger with their coins",
  "Scoreboard page and top 3 overlay",
  "Overlay editor for colours, fonts and layout",
];

// Answers shown on the home page and used for FAQPage structured data (AEO). Keep them factual.
export const FAQ: { q: string; a: string }[] = [
  {
    q: "What is QuizCast?",
    a: "QuizCast is a free live quiz hub for game streamers. You pick a game, run a timed quiz on stream, and viewers answer in Twitch or YouTube chat while an OBS overlay shows the question, hints, answer and winners.",
  },
  {
    q: "Is QuizCast free?",
    a: "Yes. QuizCast is free to use. Supporting the project through the donate page is optional.",
  },
  {
    q: "How do I add the quiz overlay to OBS?",
    a: "Open the streamer dashboard, copy your OBS overlay link from the copy icon at the top, and add it in OBS as a Browser Source at 1920 × 1080.",
  },
  {
    q: "Which games are supported?",
    a: `${liveGames.length} games are playable now: ${liveGames.map((g) => g.name).join(", ")}.${soonGames.length ? ` Coming soon: ${soonGames.map((g) => g.name).join(", ")}.` : ""}`,
  },
  {
    q: "How do viewers play along?",
    a: "Viewers type !quiz and their answer in chat, for example !quiz creeper. Small typos are accepted, and everyone who answers correctly before the timer ends wins and is shown on the overlay.",
  },
  {
    q: "Does QuizCast work with YouTube live chat and Twitch chat?",
    a: "Yes. QuizCast reads Twitch and YouTube chat through StreamElements. You add one StreamElements overlay token for each channel in Account settings. YouTube streams must be public.",
  },
  {
    q: "What are Auric coins?",
    a: `Auric coins are the points viewers win in QuizCast. A correct answer earns ${right} coins and each wrong answer costs ${wrong}, but a total never drops below zero. They belong to one streamer's channel and have no cash value.`,
  },
  {
    q: "How do viewers earn badges?",
    a: "Badges are automatic and free. The streamer sets how many Auric coins each badge needs, and when a viewer reaches that number the badge appears next to their name on the overlays and scoreboard. Badges are not lost when coins go down.",
  },
  {
    q: "What can viewers do with their coins?",
    a: "Viewers can spend coins on items the streamer adds, such as a shoutout, or on screen effects that play on the stream, like a wave of NOOB signs or a golden PRO screen. They type !coins in chat to see their balance, !shop to see what is for sale, and !redeem with the item name to buy it.",
  },
  {
    q: "Can I add my own questions?",
    a: "Yes. Signed-in users can submit questions from the question dashboard. An admin or manager approves each one before it appears in a quiz.",
  },
  {
    q: "Do I need an account to play?",
    a: "No. You can play without signing in. Going live with an OBS overlay needs a streamer account, so your overlay link is yours alone.",
  },
];
