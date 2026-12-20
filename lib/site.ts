import { GAMES } from "./config";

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
    "QuizCast is a free live quiz hub for game streamers. Run a timed quiz on stream, viewers guess in chat, and an OBS overlay shows the question, hints and answer.",
  keywords: [
    "live quiz for streamers",
    "stream quiz overlay",
    "OBS quiz overlay",
    "Twitch quiz game",
    "chat quiz game",
    "interactive stream game",
    "Dead by Daylight quiz",
    "viewer guessing game",
  ],
  locale: "en_US",
};

// Answers shown on the home page and used for FAQPage structured data (AEO). Keep them factual.
export const FAQ: { q: string; a: string }[] = [
  {
    q: "What is QuizCast?",
    a: "QuizCast is a free live quiz hub for game streamers. You pick a game, run a timed quiz on stream, and viewers guess in chat while an OBS overlay shows the question, hints and answer.",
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
    a: `${GAMES.filter((g) => g.status === "live").map((g) => `${g.name}, with ${g.modes.map((m) => m.label).join(", ")} quizzes`).join("; ")} is playable now. ${GAMES.filter((g) => g.status === "soon").map((g) => g.name).join(", ")} are coming soon.`,
  },
  {
    q: "How do viewers play along?",
    a: "Viewers type their guesses in chat. The overlay shows the answer when the question ends, and credits the first correct guess as the winner.",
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
