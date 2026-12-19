"use client";

import { useEffect, useState } from "react";
import { QUESTION_KINDS } from "@/lib/config";
import { fetchOverlay, isCloud, listGuesses, subscribeGuesses, subscribeOverlay } from "@/lib/store";
import type { Guess, OverlayState } from "@/lib/types";

// Transparent page for an OBS Browser Source. Shows nothing while the quiz is idle.
// How long the revealed answer stays on screen before the overlay clears.
const ANSWER_VISIBLE_MS = 6000;

export function OverlayView({ ownerId }: { ownerId: string }) {
  const [state, setState] = useState<OverlayState | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [winner, setWinner] = useState<Guess | null>(null);
  const [revealedAt, setRevealedAt] = useState(0);

  // Remember when this viewer saw the answer, so it can clear after a few seconds.
  useEffect(() => {
    if (state?.status === "revealed") setRevealedAt((t) => t || Date.now());
    else setRevealedAt(0);
  }, [state?.status, state?.roundId]);

  useEffect(() => {
    document.documentElement.classList.add("is-overlay");
    return () => document.documentElement.classList.remove("is-overlay");
  }, []);

  useEffect(() => {
    if (!isCloud) return;
    let active = true;
    fetchOverlay(ownerId).then((s) => active && setState(s)).catch(() => {});
    const unsubscribe = subscribeOverlay(ownerId, (s) => setState(s));
    return () => {
      active = false;
      unsubscribe();
    };
  }, [ownerId]);

  // Show the first guess the streamer marked correct for the live question.
  useEffect(() => {
    if (!isCloud || !state?.roundId) return setWinner(null);
    let active = true;
    const load = () =>
      listGuesses(ownerId, state.roundId)
        .then((rows) => active && setWinner(rows.find((g) => g.correct) ?? null))
        .catch(() => {});
    load();
    const unsub = subscribeGuesses(ownerId, load);
    return () => {
      active = false;
      unsub();
    };
  }, [ownerId, state?.roundId]);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(id);
  }, []);

  if (!isCloud) {
    return <div className="overlay-note">Overlay needs Supabase configured.</div>;
  }
  if (!state || state.status === "idle") return <div className="overlay-empty" />;
  const answerExpired = state.status === "revealed" && revealedAt > 0 && now - revealedAt > ANSWER_VISIBLE_MS;
  if (answerExpired) return <div className="overlay-empty" />;

  if (state.status === "done") {
    return (
      <div className="overlay-stage">
        <div className="overlay-card overlay-card-compact">
          <p className="overlay-eyebrow">{state.modeLabel}</p>
          <p className="overlay-title">Quiz complete</p>
        </div>
      </div>
    );
  }

  const left = state.status === "running" ? Math.max(0, (state.endAt - now) / 1000) : 0;
  const pct = state.seconds ? Math.min(1, left / state.seconds) : 0;

  return (
    <div className="overlay-stage">
      <div className="overlay-card">
        <div className="overlay-top">
          <span className="overlay-eyebrow">
            {state.modeLabel} · {state.index + 1} / {state.total}
          </span>
          {state.status === "running" && (
            <span className={`overlay-timer${left <= 10 ? " is-low" : ""}`} style={{ ["--p" as string]: pct.toFixed(4) }}>
              {Math.ceil(left)}
            </span>
          )}
        </div>

        {state.kind && <p className="overlay-kind">{QUESTION_KINDS[state.kind].label}</p>}
        <p className="overlay-title">{state.prompt}</p>

        {state.kind === "icon" && state.imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- user-supplied URLs
          <img className="overlay-img" src={state.imageUrl} alt="" />
        )}
        {state.description && <p className="overlay-desc">{state.description}</p>}

        {state.hints.length > 0 && (
          <ol className="overlay-hints">
            {state.hints.map((h, i) => (
              <li key={i}>
                <span>Hint {i + 1}</span> {h}
              </li>
            ))}
          </ol>
        )}

        {winner && (
          <div className="overlay-winner">✓ {winner.name} got it</div>
        )}

        {state.status === "revealed" && state.answer && (
          <div className="overlay-answer">
            <span>{state.timedOut ? "Time's up" : "Answer"}</span>
            <strong>{state.answer}</strong>
          </div>
        )}
      </div>
    </div>
  );
}
