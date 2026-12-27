"use client";

import { useEffect, useRef, useState } from "react";
import { fetchChatTokens, isCloud, saveChatTokens } from "@/lib/store";
import { openChat, type ChatMessage } from "@/lib/chat";
import { useAuth, useToast } from "./providers";

// Lets each streamer connect their own chat: one StreamElements overlay token per platform account.
// The quiz page reads all of them while a question is running.
export function ChatConnection() {
  const { user } = useAuth();
  const toast = useToast();
  const [saved, setSaved] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  // Busy until the saved accounts have loaded, so adding one can never overwrite the others.
  const [busy, setBusy] = useState(true);
  const [testing, setTesting] = useState(false);
  const [status, setStatus] = useState<Record<number, string>>({});
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const stopTest = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!user || !isCloud) return;
    fetchChatTokens(user.id)
      .then((tokens) => {
        setSaved(tokens);
        setBusy(false);
      })
      .catch(() => toast("Could not load your chat accounts. Reload the page to try again.", "error"));
  }, [user, toast]);

  // Stop the test feed when leaving the page or when the token changes.
  useEffect(() => () => stopTest.current?.(), []);

  if (!isCloud) return null;
  if (!user) {
    return (
      <section className="panel chat-connection">
        <h2>Chat connection</h2>
        <p className="muted">Sign in to connect your chat.</p>
      </section>
    );
  }

  function endTest() {
    stopTest.current?.();
    stopTest.current = null;
    setTesting(false);
  }

  async function store(tokens: string[], done: string) {
    if (!user) return;
    setBusy(true);
    try {
      await saveChatTokens(user.id, tokens);
      endTest();
      setSaved(tokens);
      setDraft("");
      toast(done, "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not save the chat connection", "error");
    } finally {
      setBusy(false);
    }
  }

  function add() {
    const token = draft.trim();
    if (!token) return;
    if (/\s/.test(token) || token.length < 10) return toast("That does not look like an overlay token. Copy it again from StreamElements.", "error");
    if (saved.includes(token)) return toast("That token is already added. In StreamElements, switch to your other channel before copying.", "error");
    store([...saved, token], "Chat account added. Press Test chat to check messages arrive.");
  }

  function toggleTest() {
    if (testing) return endTest();
    if (!saved.length) return;
    setMessages([]);
    setStatus({});
    setTesting(true);
    stopTest.current = openChat(
      saved,
      (msg) => setMessages((m) => [...m.slice(-49), msg]),
      (i, text) => setStatus((s) => ({ ...s, [i]: text }))
    );
  }

  return (
    <section className="panel chat-connection">
      <h2>Chat connection</h2>
      <p className="muted small">
        Add one StreamElements overlay token for each platform you stream on. A token only reads chat from the channel it was
        copied from, so a Twitch token never brings in YouTube chat. In the StreamElements dashboard, click your avatar, switch
        to the channel you want (Twitch or YouTube), copy its overlay token, and paste it here. YouTube streams must be public:
        StreamElements cannot read private or unlisted ones.
      </p>

      {saved.length > 0 && (
        <ul className="chat-accounts">
          {saved.map((token, i) => (
            <li key={token}>
              <strong>Chat account {i + 1}</strong>
              <span className="muted small">token ending {token.slice(-4)}</span>
              {testing && <span className="muted small chat-account-status">{status[i] || "Connecting..."}</span>}
              <button
                className="btn btn-sm btn-danger"
                type="button"
                disabled={busy}
                onClick={() => store(saved.filter((t) => t !== token), "Chat account removed.")}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <form
        className="chat-connection-form"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <input
          type="password"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={saved.length ? "Paste the token of another channel" : "Paste your overlay token"}
          autoComplete="off"
          aria-label="StreamElements overlay token"
        />
        <button className="btn btn-primary" type="submit" disabled={busy || !draft.trim()}>
          Add account
        </button>
        {saved.length > 0 && (
          <button className="btn" type="button" onClick={toggleTest}>
            {testing ? "Stop test" : "Test chat"}
          </button>
        )}
      </form>

      {testing && (
        <div className="chat-test">
          <ol className="chat-test-list">
            {messages.length === 0 && <li className="muted small">No messages yet. Send a chat message to see it here.</li>}
            {messages.map((m, i) => (
              <li key={i}>
                <span className="badge badge-soft">{m.provider || "chat"}</span> <strong>{m.name}</strong> {m.text}
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
