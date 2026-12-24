#!/usr/bin/env node
// Chat bridge: reads Twitch and YouTube live chat and saves each message as a guess for the live question.
// Run it on the streamer's computer while live. Needs Node 22 or newer (built-in WebSocket and fetch).
// From the project folder:
//   node --env-file-if-exists=.env.local scripts/chat/chat-bridge.mjs
// with QC_OWNER_ID, TWITCH_CHANNEL and, for YouTube, YOUTUBE_API_KEY and YOUTUBE_VIDEO_ID set in the same
// shell or .env.local.
//
// Environment:
//   QC_OWNER_ID             your QuizCast user id (from the overlay URL)
//   QC_SUPABASE_URL         the Supabase project URL
//   QC_SUPABASE_ANON_KEY    the Supabase anon key (public, the same one the site uses)
//   TWITCH_CHANNEL          optional, your Twitch channel name (reads anonymously, no login)
//   YOUTUBE_API_KEY         optional, a YouTube Data API key
//   YOUTUBE_VIDEO_ID        optional, the id of your live stream (the part after v= in its URL)
//
// Only messages sent while a question is running count. Scoring happens in the quiz page at reveal.
import { parseTwitchLine, toGuess } from "./chat-lib.mjs";

const env = process.env;
const OWNER = env.QC_OWNER_ID;
// The Supabase settings fall back to the ones the site already uses (.env.local), so nothing is typed twice.
const SB_URL = (env.QC_SUPABASE_URL ?? env.NEXT_PUBLIC_SUPABASE_URL)?.replace(/\/$/, "");
const SB_KEY = env.QC_SUPABASE_ANON_KEY ?? env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (!OWNER || !SB_URL || !SB_KEY) {
  console.error("Set QC_OWNER_ID, QC_SUPABASE_URL and QC_SUPABASE_ANON_KEY first (see the top of this file).");
  process.exit(1);
}
if (!env.TWITCH_CHANNEL && !(env.YOUTUBE_API_KEY && env.YOUTUBE_VIDEO_ID)) {
  console.error("Set TWITCH_CHANNEL and/or YOUTUBE_API_KEY with YOUTUBE_VIDEO_ID.");
  process.exit(1);
}

const headers = { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, "Content-Type": "application/json" };
let liveRound = null; // roundId of the running question, or null when no question is running
const seen = new Set(); // round|name|answer already saved, so repeats do not fill the table

// Keeps liveRound in step with the quiz: only a running question takes answers.
async function watchRound() {
  const tick = async () => {
    try {
      const res = await fetch(`${SB_URL}/rest/v1/quiz_overlay_state?owner_id=eq.${OWNER}&select=state`, { headers });
      const rows = await res.json();
      const state = rows[0]?.state;
      liveRound = state?.status === "running" ? state.roundId : null;
    } catch (err) {
      console.error("Could not read the quiz state:", err.message);
    }
  };
  await tick();
  setInterval(tick, 2000);
}

async function saveMessage(name, text) {
  if (!liveRound) return;
  const guess = toGuess(name, text);
  if (!guess) return;
  const key = `${liveRound}|${guess.name}|${guess.guess.toLowerCase()}`;
  if (seen.has(key)) return;
  seen.add(key);
  const res = await fetch(`${SB_URL}/rest/v1/quiz_guesses`, {
    method: "POST",
    headers: { ...headers, Prefer: "return=minimal" },
    body: JSON.stringify({ owner_id: OWNER, round_id: liveRound, name: guess.name, guess: guess.guess }),
  });
  if (!res.ok) console.error("Could not save a chat answer:", res.status, await res.text());
  else console.log(`[${guess.name}] ${guess.guess}`);
}

// Twitch: anonymous read-only login (justinfan) over the IRC WebSocket. No token needed to read.
function connectTwitch(channel) {
  const ws = new WebSocket("wss://irc-ws.chat.twitch.tv:443");
  ws.onopen = () => {
    ws.send("CAP REQ :twitch.tv/tags");
    ws.send("PASS SCHMOOPIIE");
    ws.send(`NICK justinfan${Math.floor(10000 + Math.random() * 80000)}`);
    ws.send(`JOIN #${channel.toLowerCase()}`);
    console.log(`Twitch: reading #${channel}`);
  };
  ws.onmessage = (event) => {
    for (const line of String(event.data).split("\r\n")) {
      const msg = parseTwitchLine(line);
      if (!msg) continue;
      if (msg.type === "ping") ws.send("PONG :tmi.twitch.tv");
      else saveMessage(msg.name, msg.text).catch((err) => console.error(err.message));
    }
  };
  ws.onclose = () => {
    console.error("Twitch connection closed; reconnecting in 5 seconds.");
    setTimeout(() => connectTwitch(channel), 5000);
  };
  ws.onerror = () => {};
}

// YouTube: find the live chat for the stream, then poll it with the Data API.
async function connectYouTube(apiKey, videoId) {
  const base = "https://www.googleapis.com/youtube/v3";
  const video = await (await fetch(`${base}/videos?part=liveStreamingDetails&id=${videoId}&key=${apiKey}`)).json();
  const chatId = video.items?.[0]?.liveStreamingDetails?.activeLiveChatId;
  if (!chatId) throw new Error("No live chat found for YOUTUBE_VIDEO_ID. Is the stream live?");
  console.log("YouTube: reading live chat");
  let pageToken = "";
  for (;;) {
    const url = `${base}/liveChat/messages?part=snippet,authorDetails&liveChatId=${chatId}&key=${apiKey}${pageToken ? `&pageToken=${pageToken}` : ""}`;
    const data = await (await fetch(url)).json();
    if (data.error) throw new Error(`YouTube: ${data.error.message}`);
    for (const item of data.items ?? []) {
      if (item.snippet?.type !== "textMessageEvent") continue;
      saveMessage(item.authorDetails?.displayName, item.snippet.displayMessage).catch((err) => console.error(err.message));
    }
    pageToken = data.nextPageToken ?? "";
    await new Promise((r) => setTimeout(r, Math.max(data.pollingIntervalMillis ?? 2000, 2000)));
  }
}

await watchRound();
if (env.TWITCH_CHANNEL) connectTwitch(env.TWITCH_CHANNEL);
if (env.YOUTUBE_API_KEY && env.YOUTUBE_VIDEO_ID) {
  connectYouTube(env.YOUTUBE_API_KEY, env.YOUTUBE_VIDEO_ID).catch((err) => console.error(err.message));
}
