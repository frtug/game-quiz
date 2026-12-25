#!/usr/bin/env node
// Chat bridge: reads Twitch, YouTube and StreamElements live chat and saves each message as a guess for the live question.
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
//   YOUTUBE_HANDLE          your YouTube handle (for example @yourname), used to find your live stream
//   YOUTUBE_CHANNEL_ID      or your channel id (starts with UC); either one works
//   YOUTUBE_VIDEO_ID        optional, only if you want to pick a specific stream
//   STREAMELEMENTS_JWT      optional, your StreamElements JWT (dashboard > avatar > your channel > copy token).
//                           Reads the unified chat feed for every platform linked to that StreamElements account.
//   STREAMELEMENTS_CHANNEL_ID  optional, your StreamElements channel id; the token already identifies the channel.
//
// Only "!quiz <answer>" messages sent while a question is running count. Scoring happens in the quiz page at reveal.
import { answerFromChat, parseStreamElementsFrame, parseTwitchLine, toGuess } from "./chat-lib.mjs";

const env = process.env;
const OWNER = env.QC_OWNER_ID;
// The Supabase settings fall back to the ones the site already uses (.env.local), so nothing is typed twice.
const SB_URL = (env.QC_SUPABASE_URL ?? env.NEXT_PUBLIC_SUPABASE_URL)?.replace(/\/$/, "");
const SB_KEY = env.QC_SUPABASE_ANON_KEY ?? env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (!OWNER || !SB_URL || !SB_KEY) {
  console.error("Set QC_OWNER_ID, QC_SUPABASE_URL and QC_SUPABASE_ANON_KEY first (see the top of this file).");
  process.exit(1);
}
if (!env.TWITCH_CHANNEL && !env.YOUTUBE_API_KEY && !env.STREAMELEMENTS_JWT) {
  console.error("Set TWITCH_CHANNEL, YOUTUBE_API_KEY (with YOUTUBE_CHANNEL_ID or YOUTUBE_HANDLE) and/or STREAMELEMENTS_JWT.");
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
  // Every chat line is logged so you can see what the bridge received and why it was kept or skipped.
  if (!liveRound) return console.log(`[skipped, no question running] ${name}: ${text}`);
  const answer = answerFromChat(text);
  if (!answer) return console.log(`[skipped, not a !quiz answer] ${name}: ${text}`);
  const guess = toGuess(name, answer);
  if (!guess) return;
  const key = `${liveRound}|${guess.name}|${guess.guess.toLowerCase()}`;
  if (seen.has(key)) return console.log(`[skipped, already saved] ${guess.name}: ${guess.guess}`);
  seen.add(key);
  const res = await fetch(`${SB_URL}/rest/v1/quiz_guesses`, {
    method: "POST",
    headers: { ...headers, Prefer: "return=minimal" },
    body: JSON.stringify({ owner_id: OWNER, round_id: liveRound, name: guess.name, guess: guess.guess }),
  });
  if (!res.ok) console.error("Could not save a chat answer:", res.status, await res.text());
  else console.log(`[saved] ${guess.name}: ${guess.guess}`);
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

// YouTube: find your live stream (by channel id or handle), then poll its live chat with the Data API.
const YT = "https://www.googleapis.com/youtube/v3";

async function ytGet(path, key) {
  const data = await (await fetch(`${YT}/${path}&key=${key}`)).json();
  if (data.error) throw new Error(`YouTube: ${data.error.message}`);
  return data;
}

// Your channel id: given directly, or looked up from the handle (for example @yourname).
async function resolveChannelId(apiKey) {
  if (env.YOUTUBE_CHANNEL_ID) return env.YOUTUBE_CHANNEL_ID;
  if (!env.YOUTUBE_HANDLE) return null;
  const handle = env.YOUTUBE_HANDLE.startsWith("@") ? env.YOUTUBE_HANDLE : `@${env.YOUTUBE_HANDLE}`;
  const data = await ytGet(`channels?part=id&forHandle=${encodeURIComponent(handle)}`, apiKey);
  return data.items?.[0]?.id ?? null;
}

// The video id of the stream that is live right now on your channel (or the id you set).
async function findLiveVideo(apiKey, channelId) {
  if (env.YOUTUBE_VIDEO_ID) return env.YOUTUBE_VIDEO_ID;
  const data = await ytGet(`search?part=id&channelId=${channelId}&eventType=live&type=video&maxResults=1`, apiKey);
  return data.items?.[0]?.id?.videoId ?? null;
}

async function connectYouTube(apiKey) {
  const channelId = await resolveChannelId(apiKey);
  if (!channelId && !env.YOUTUBE_VIDEO_ID) throw new Error("Set YOUTUBE_CHANNEL_ID or YOUTUBE_HANDLE so the stream can be found.");
  // Wait for the stream to go live, checking once a minute.
  let videoId = null;
  let chatId = null;
  while (!chatId) {
    videoId = await findLiveVideo(apiKey, channelId);
    if (videoId) {
      const video = await ytGet(`videos?part=liveStreamingDetails&id=${videoId}`, apiKey);
      chatId = video.items?.[0]?.liveStreamingDetails?.activeLiveChatId ?? null;
    }
    if (!chatId) {
      console.log("YouTube: no live stream yet, checking again in a minute.");
      await new Promise((r) => setTimeout(r, 60000));
    }
  }
  console.log(`YouTube: reading live chat for video ${videoId}`);
  let pageToken = "";
  for (;;) {
    const data = await ytGet(
      `liveChat/messages?part=snippet,authorDetails&liveChatId=${chatId}${pageToken ? `&pageToken=${pageToken}` : ""}`,
      apiKey
    );
    for (const item of data.items ?? []) {
      if (item.snippet?.type !== "textMessageEvent") continue;
      saveMessage(item.authorDetails?.displayName, item.snippet.displayMessage).catch((err) => console.error(err.message));
    }
    pageToken = data.nextPageToken ?? "";
    await new Promise((r) => setTimeout(r, Math.max(data.pollingIntervalMillis ?? 2000, 2000)));
  }
}

// StreamElements: one websocket for every platform linked to your StreamElements account. Subscribes to the
// unified channel.chat topic (scope overlays:read). The token is sent only in the subscribe frame, never logged.
const SE_URL = "wss://astro.streamelements.com/";
function connectStreamElements(token) {
  const ws = new WebSocket(SE_URL);
  ws.onmessage = (event) => {
    let frame;
    try {
      frame = JSON.parse(String(event.data));
    } catch {
      return;
    }
    if (frame.type === "welcome") {
      const data = { topic: "channel.chat", token, token_type: "jwt" };
      if (env.STREAMELEMENTS_CHANNEL_ID) data.room = env.STREAMELEMENTS_CHANNEL_ID;
      ws.send(JSON.stringify({ type: "subscribe", nonce: crypto.randomUUID(), data }));
      console.log("StreamElements: subscribing to chat");
    } else if (frame.type === "response") {
      if (frame.error) console.error("StreamElements error:", frame.error, frame.data?.message ?? "");
      else console.log("StreamElements: subscribed to chat");
    } else if (frame.type === "reconnect") {
      // Server is restarting; the close handler below reconnects.
      ws.close();
    } else {
      const msg = parseStreamElementsFrame(frame);
      if (msg) saveMessage(msg.name, msg.text).catch((err) => console.error(err.message));
    }
  };
  ws.onclose = () => {
    console.error("StreamElements connection closed; reconnecting in 5 seconds.");
    setTimeout(() => connectStreamElements(token), 5000);
  };
  ws.onerror = () => {};
}

await watchRound();
if (env.TWITCH_CHANNEL) connectTwitch(env.TWITCH_CHANNEL);
if (env.STREAMELEMENTS_JWT) connectStreamElements(env.STREAMELEMENTS_JWT);
if (env.YOUTUBE_API_KEY) {
  connectYouTube(env.YOUTUBE_API_KEY).catch((err) => console.error(err.message));
}
