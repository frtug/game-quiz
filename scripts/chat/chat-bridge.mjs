#!/usr/bin/env node
// Chat bridge: reads live chat from StreamElements and saves each "!quiz <answer>" as a guess for the live question.
// Run it on the streamer's computer while live. Needs Node 22 or newer (built-in WebSocket and fetch).
// From the project folder:
//   node --env-file-if-exists=.env.local scripts/chat/chat-bridge.mjs
//
// Environment:
//   QC_OWNER_ID                your QuizCast user id (from the overlay URL)
//   QC_SUPABASE_URL            the Supabase project URL (falls back to NEXT_PUBLIC_SUPABASE_URL)
//   QC_SUPABASE_ANON_KEY       the Supabase anon key (falls back to NEXT_PUBLIC_SUPABASE_ANON_KEY)
//   STREAMELEMENTS_JWT         your StreamElements JWT (dashboard > avatar > your channel > copy token).
//                              Chat from every platform linked to that StreamElements account comes through here.
//   STREAMELEMENTS_CHANNEL_ID  optional, your StreamElements channel id; the token already identifies the channel.
//
// Only "!quiz <answer>" messages sent while a question is running count. Scoring happens in the quiz page at reveal.
import { answerFromChat, parseStreamElementsFrame, toGuess } from "./chat-lib.mjs";

const env = process.env;
const OWNER = env.QC_OWNER_ID;
// The Supabase settings fall back to the ones the site already uses (.env.local), so nothing is typed twice.
const SB_URL = (env.QC_SUPABASE_URL ?? env.NEXT_PUBLIC_SUPABASE_URL)?.replace(/\/$/, "");
const SB_KEY = env.QC_SUPABASE_ANON_KEY ?? env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (!OWNER || !SB_URL || !SB_KEY) {
  console.error("Set QC_OWNER_ID, QC_SUPABASE_URL and QC_SUPABASE_ANON_KEY first (see the top of this file).");
  process.exit(1);
}
if (!env.STREAMELEMENTS_JWT) {
  console.error("Set STREAMELEMENTS_JWT first (see the top of this file).");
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
connectStreamElements(env.STREAMELEMENTS_JWT);
