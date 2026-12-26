"use client";

import { useEffect, useState } from "react";
import { QUESTION_KINDS } from "@/lib/config";
import { fetchOverlay, isCloud, listGuesses, subscribeGuesses, subscribeOverlay, submitGuess } from "@/lib/store";
import type { OverlayState } from "@/lib/types";
import { EmptyState } from "./empty-state";

const SENT_KEY = "gamequiz:guessed";

// Phone-friendly page for viewers. Anyone can guess; no sign-in needed.
export function GuessView({ ownerId }: { ownerId: string }) {
  const [state, setState] = useState<OverlayState | null>(null);
  const [name, setName] = useState("");
  const [guess, setGuess] = useState("");
  const [sentRound, setSentRound] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [winners, setWinners] = useState<string[]>([]);

  useEffect(() => {
    setName(localStorage.getItem("gamequiz:name") ?? "");
  }, []);

  useEffect(() => {
    if (!isCloud) return;
    let active = true;
    fetchOverlay(ownerId).then((s) => active && setState(s)).catch(() => {});
    const unsub = subscribeOverlay(ownerId, (s) => setState(s));
    return () => {
      active = false;
      unsub();
    };
  }, [ownerId]);

  // Show who got the live question right, once the streamer marks a guess.
  useEffect(() => {
    if (!isCloud || !state?.roundId) return setWinners([]);
    let active = true;
    const load = () =>
      listGuesses(ownerId, state.roundId)
        .then((rows) => active && setWinners([...new Set(rows.filter((g) => g.correct).map((g) => g.name))]))
        .catch(() => {});
    load();
    const unsub = subscribeGuesses(ownerId, load);
    return () => {
      active = false;
      unsub();
    };
  }, [ownerId, state?.roundId]);

  useEffect(() => {
    if (!state?.roundId) return;
    setSentRound(localStorage.getItem(SENT_KEY) === state.roundId ? state.roundId : null);
  }, [state?.roundId]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const text = guess.trim();
    if (!text || !state?.roundId) return;
    setBusy(true);
    setError("");
    try {
      const who = name.trim().slice(0, 24) || "Viewer";
      localStorage.setItem("gamequiz:name", who);
      await submitGuess(ownerId, state.roundId, who, text.slice(0, 80));
      localStorage.setItem(SENT_KEY, state.roundId);
      setSentRound(state.roundId);
      setGuess("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send your guess.");
    } finally {
      setBusy(false);
    }
  }

  if (!isCloud) {
    return <Shell><EmptyState icon="💬" title="Chat guessing is not set up here" body="Guessing needs Supabase to be configured." /></Shell>;
  }
  if (!state || state.status === "idle") {
    return <Shell><p className="guess-wait">Waiting for the next question…</p></Shell>;
  }
  if (state.status === "done") {
    return <Shell><p className="guess-wait">Quiz complete. Thanks for playing!</p></Shell>;
  }

  const alreadySent = sentRound === state.roundId;
  const kindLabel = state.kind ? QUESTION_KINDS[state.kind].label : "";

  return (
    <Shell>
      <div className="guess-card">
        <p className="eyebrow">{state.modeLabel} · {state.index + 1} / {state.total}</p>
        {kindLabel && <span className="badge">{kindLabel}</span>}
        <h2 className="guess-prompt">{state.prompt}</h2>
        {state.kind === "icon" && state.imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- user-supplied URLs
          <img className="guess-img" src={state.imageUrl} alt="Picture to identify" />
        )}
        {state.description && state.description !== state.prompt && <blockquote className="q-desc">{state.description}</blockquote>}
        {state.hints.length > 0 && (
          <ol className="hints">
            {state.hints.map((h, i) => (
              <li key={i}><span className="hint-label">Hint {i + 1}</span>{h}</li>
            ))}
          </ol>
        )}

        {winners.length > 0 && (
          <div className="answer is-visible">
            <span className="label">Got it</span>
            <strong>{winners.join(", ")}</strong>
          </div>
        )}

        {state.status === "revealed" && state.answer && winners.length === 0 && (
          <>
            <p className="no-winner">No winner</p>
            <div className="answer is-visible">
              <span className="label">Answer</span>
              <strong>{state.answer}</strong>
            </div>
          </>
        )}

        {state.status === "running" && (
          alreadySent ? (
            <p className="guess-wait">Guess sent. Good luck!</p>
          ) : (
            <form className="guess-form" onSubmit={send}>
              <input className="input" placeholder="Your name (optional)" maxLength={24} value={name} onChange={(e) => setName(e.target.value)} />
              <div className="copy-row">
                <input className="input" placeholder="Type your answer" maxLength={80} value={guess} onChange={(e) => setGuess(e.target.value)} required />
                <button className="btn btn-primary" type="submit" disabled={busy || !guess.trim()}>Send</button>
              </div>
              {error && <p className="form-error">{error}</p>}
            </form>
          )
        )}
      </div>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="guess-shell">
      <header className="guess-head">
        <span className="brand-mark">QC</span>
        <span>QuizCast · Chat guess</span>
      </header>
      {children}
    </main>
  );
}
