// Parsing helpers for the chat bridge. No network code here, so they can be tested on their own.

// Twitch IRC line → { type: "ping" } | { type: "message", name, text } | null.
// Tags carry the display name when the "twitch.tv/tags" capability is on.
export function parseTwitchLine(line) {
  if (line.startsWith("PING")) return { type: "ping" };
  let rest = line;
  let tags = {};
  if (rest.startsWith("@")) {
    const space = rest.indexOf(" ");
    for (const pair of rest.slice(1, space).split(";")) {
      const eq = pair.indexOf("=");
      if (eq > 0) tags[pair.slice(0, eq)] = pair.slice(eq + 1);
    }
    rest = rest.slice(space + 1);
  }
  const match = rest.match(/^:([^!]+)!\S+ PRIVMSG #\S+ :(.*)$/);
  if (!match) return null;
  const login = match[1];
  const name = tags["display-name"] || login;
  return { type: "message", name, text: match[2] };
}

// StreamElements Astro websocket frame → { type: "message", name, text } | null.
// Only "channel.chat" message events count (the unified feed for Twitch, YouTube, Kick and X).
// Deletes, bans and welcome/response frames return null.
export function parseStreamElementsFrame(frame) {
  if (frame?.type !== "message" || frame.topic !== "channel.chat") return null;
  const event = frame.data;
  if (event?.event !== "message") return null;
  const name = event.author?.name || event.author?.login;
  const text = event.text;
  if (!name || typeof text !== "string") return null;
  return { type: "message", name, text, provider: event.provider };
}

// Clean up one chat message into a guess that fits quiz_guesses (name 1-24, guess 1-80 characters).
export function toGuess(name, text) {
  const cleanName = String(name ?? "").replace(/\s+/g, " ").trim().slice(0, 24);
  const guess = String(text ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
  if (!cleanName || !guess) return null;
  return { name: cleanName, guess };
}

// Only messages that start with "!quiz" count as answers. "!quiz Leon Kennedy" → "Leon Kennedy".
// Surrounding quotes are dropped too. Returns null for any other chat message.
export function answerFromChat(text) {
  const match = String(text ?? "").trim().match(/^!quiz\s+(.+)$/i);
  if (!match) return null;
  return match[1].trim().replace(/^["'“”]+|["'“”]+$/g, "").trim() || null;
}
