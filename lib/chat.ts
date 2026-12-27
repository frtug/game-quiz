// Live chat through StreamElements, used by the quiz page with the streamer's own overlay token.
// A token only covers the platform account it was copied from: a Twitch token never carries YouTube chat.
// So a streamer on both saves one token for each, and every token gets its own connection.

// Opens one connection per token. onStatus also says which token the text is about.
export function openChat(tokens: string[], onMessage: (msg: ChatMessage) => void, onStatus: (index: number, text: string) => void): () => void {
  const closers = tokens.map((token, i) => openStreamElements(token, onMessage, (text) => onStatus(i, text)));
  return () => closers.forEach((close) => close());
}

export type ChatMessage = { id: string; provider: string; viewerId: string; name: string; text: string }; // id and viewerId are "" when the platform sends none

// StreamElements Astro frame → a chat message, or null for anything else (welcome, responses, deletes, other topics).
export function parseStreamElementsFrame(frame: unknown): ChatMessage | null {
  const f = frame as { type?: string; topic?: string; data?: { event?: string; provider?: string; id?: string; text?: unknown; author?: { id?: string | number; name?: string; login?: string } } } | null;
  if (f?.type !== "message" || f.topic !== "channel.chat") return null;
  const d = f.data;
  if (d?.event !== "message" || typeof d.text !== "string") return null;
  const name = d.author?.name || d.author?.login;
  if (!name) return null;
  return { id: String(d.id ?? ""), provider: d.provider ?? "", viewerId: String(d.author?.id ?? d.author?.login ?? ""), name, text: d.text };
}

// "!quiz <answer>" → "<answer>". Surrounding quotes and < > are dropped (viewers copy them from the overlay). Any other message returns null.
export function answerFromChat(text: string): string | null {
  const match = String(text ?? "").trim().match(/^!quiz\s+(.+)$/i);
  if (!match) return null;
  return match[1].trim().replace(/^["'“”<]+|["'“”>]+$/g, "").trim() || null;
}

// Clean up a chat answer into a guess that fits the guess table (name 1-24, guess 1-80 characters).
export function toGuess(name: string, text: string): { name: string; guess: string } | null {
  const cleanName = String(name ?? "").replace(/\s+/g, " ").trim().slice(0, 24);
  const guess = String(text ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
  if (!cleanName || !guess) return null;
  return { name: cleanName, guess };
}

// Opens the StreamElements socket with an overlay token and calls onMessage for each chat message.
// Reconnects if the connection drops. Returns a function that closes it for good.
export function openStreamElements(
  token: string,
  onMessage: (msg: ChatMessage) => void,
  onStatus: (text: string) => void
): () => void {
  let socket: WebSocket | null = null;
  let retry: ReturnType<typeof setTimeout> | null = null;
  let closed = false;

  const connect = () => {
    if (closed) return;
    const ws = new WebSocket("wss://astro.streamelements.com/");
    socket = ws;
    ws.onopen = () => onStatus("Connected. Waiting for StreamElements...");
    ws.onmessage = (event) => {
      let frame: { type?: string; error?: string; data?: { message?: string } } | null;
      try {
        frame = JSON.parse(String(event.data));
      } catch {
        return;
      }
      if (frame?.type === "welcome") {
        ws.send(
          JSON.stringify({
            type: "subscribe",
            nonce: crypto.randomUUID(),
            data: { topic: "channel.chat", token, token_type: "apikey" },
          })
        );
        onStatus("Signed in. Subscribing to chat...");
      } else if (frame?.type === "response") {
        if (frame.error) onStatus(`StreamElements rejected the token: ${frame.error} ${frame.data?.message ?? ""}`.trim());
        else onStatus("Chat connected. Waiting for messages...");
      } else if (frame?.type === "reconnect") {
        ws.close();
      } else {
        const msg = parseStreamElementsFrame(frame);
        if (msg) onMessage(msg);
      }
    };
    ws.onerror = () => onStatus("Could not open the StreamElements connection. Check your internet.");
    ws.onclose = (event) => {
      if (closed) return;
      onStatus(`Chat connection closed (code ${event.code}). Reconnecting...`);
      retry = setTimeout(connect, 5000);
    };
  };

  connect();
  return () => {
    closed = true;
    if (retry) clearTimeout(retry);
    socket?.close();
  };
}
