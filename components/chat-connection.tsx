"use client";

import { useEffect, useRef, useState } from "react";
import { fetchChatToken, isCloud, removeChatToken, saveChatToken } from "@/lib/store";
import { openStreamElements, type ChatMessage } from "@/lib/chat";
import { useAuth, useToast } from "./providers";

// Lets each streamer connect their own chat: paste the StreamElements overlay token once,
// and the quiz page reads Twitch and YouTube chat with it while a question is running.
export function ChatConnection() {
  const { user } = useAuth();
  const toast = useToast();
  const [saved, setSaved] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const [status, setStatus] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const stopTest = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!user || !isCloud) return;
    fetchChatToken(user.id).then(setSaved).catch(() => setSaved(null));
  }, [user]);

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

  async function save() {
    if (!user || !draft.trim()) return;
    setBusy(true);
    try {
      await saveChatToken(user.id, draft);
      setSaved(draft.trim());
      setDraft("");
      toast("Chat connected. Your quiz page will read chat while a question runs.", "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not save the token", "error");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!user) return;
    setBusy(true);
    try {
      stopTest.current?.();
      setTesting(false);
      await removeChatToken(user.id);
      setSaved(null);
      toast("Chat disconnected. Quizzes will show questions and answers without winners.", "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not remove the token", "error");
    } finally {
      setBusy(false);
    }
  }

  function toggleTest() {
    if (testing) {
      stopTest.current?.();
      setTesting(false);
      return;
    }
    if (!saved) return;
    setMessages([]);
    setTesting(true);
    stopTest.current = openStreamElements(
      saved,
      (msg) => setMessages((m) => [...m.slice(-49), msg]),
      (text) => setStatus(text)
    );
  }

  return (
    <section className="panel chat-connection">
      <h2>Chat connection</h2>
      <p className="muted small">
        Paste your StreamElements overlay token (StreamElements dashboard: avatar, your channel, overlay token). Your quiz page
        will read Twitch and YouTube chat with it while a question runs. Without a token, quizzes still show questions and
        answers, just without winners. YouTube streams must be public.
      </p>

      {saved ? (
        <p>
          <span className="badge badge-ok">Connected</span>{" "}
          <button className="btn btn-sm" type="button" onClick={toggleTest}>
            {testing ? "Stop test" : "Test chat"}
          </button>{" "}
          <button className="btn btn-sm btn-danger" type="button" onClick={remove} disabled={busy}>
            Remove token
          </button>
        </p>
      ) : (
        <form
          className="chat-connection-form"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <input
            type="password"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Paste your overlay token"
            autoComplete="off"
            aria-label="StreamElements overlay token"
          />
          <button className="btn btn-primary" type="submit" disabled={busy || !draft.trim()}>
            Save token
          </button>
        </form>
      )}

      {testing && (
        <div className="chat-test">
          <p className="muted small">{status || "Connecting..."}</p>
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
