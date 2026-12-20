"use client";

import { useEffect, useRef, useState } from "react";
import { QUESTION_KINDS, hintUnlockAt } from "@/lib/config";
import { fetchOverlay, isCloud, listGuesses, subscribeGuesses, subscribeOverlay } from "@/lib/store";
import type { Guess, OverlayState } from "@/lib/types";

// Transparent page for an OBS Browser Source. Shows nothing while the quiz is idle.
// How long the revealed answer stays on screen before the overlay pops out.
const ANSWER_VISIBLE_MS = 3000;
// Length of the pop-out animation before the overlay is cleared (matches CSS).
const LEAVE_MS = 400;

// A short two-tone "pop" played when the answer appears. Generated with Web Audio, no file needed.
function playPop() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(620, t);
    osc.frequency.exponentialRampToValueAtTime(1240, t + 0.12);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.16, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.28);
    osc.onended = () => void ctx.close();
  } catch {
    // Audio is optional; ignore if the browser blocks it.
  }
}

export function OverlayView({ ownerId }: { ownerId: string }) {
  const [state, setState] = useState<OverlayState | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [winner, setWinner] = useState<Guess | null>(null);
  const [revealedAt, setRevealedAt] = useState(0);
  const poppedRound = useRef<string | null>(null);

  // The overlay reveals on its own when the timer runs out, so it does not depend on the
  // quiz page being open or in the foreground (browsers slow timers in background tabs).
  const timeUp = !!state && state.status === "running" && state.endAt > 0 && now >= state.endAt;
  const shownRevealed = !!state && (state.status === "revealed" || timeUp);

  // Remember when the answer appeared, so it can pop out a few seconds later.
  useEffect(() => {
    if (!shownRevealed) {
      setRevealedAt(0);
      return;
    }
    setRevealedAt((t) => t || (state?.status === "revealed" ? Date.now() : state?.endAt ?? Date.now()));
    if (state?.roundId && poppedRound.current !== state.roundId) {
      poppedRound.current = state.roundId;
      playPop();
    }
  }, [shownRevealed, state?.status, state?.roundId, state?.endAt]);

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
  const sinceReveal = shownRevealed && revealedAt > 0 ? now - revealedAt : 0;
  const leaving = sinceReveal > ANSWER_VISIBLE_MS;
  if (sinceReveal > ANSWER_VISIBLE_MS + LEAVE_MS) return <div className="overlay-empty" />;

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
      <div className={`overlay-card${leaving ? " is-leaving" : ""}`}>
        {shownRevealed && state.answerImage && (
          // eslint-disable-next-line @next/next/no-img-element -- official CDN URLs
          <img className="overlay-art" src={state.answerImage} alt="" />
        )}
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

        <ol className="overlay-hints">
          {[0, 1, 2].map((i) => {
            const shown = i < state.hints.length;
            return (
              <li key={i} className={`overlay-hint${shown ? " is-shown" : " is-locked"}`}>
                {/* Scratch-card layer: peels off the hint once when it unlocks. */}
                {shown && <i className="scratch-layer" aria-hidden="true" />}
                <span>Hint {i + 1}</span>
                {shown ? state.hints[i] : `Unlocks at ${Math.round(hintUnlockAt(i, state.seconds))}s`}
              </li>
            );
          })}
        </ol>

        <div className="overlay-result">
          <div className={`overlay-winner${winner ? " is-visible" : ""}`}>{winner ? `✓ ${winner.name} got it` : "\u00a0"}</div>
          <div className={`overlay-answer${shownRevealed && state.answer ? " is-visible" : ""}`}>
            <span>{state.timedOut || timeUp ? "Time's up" : "Answer"}</span>
            <strong>{shownRevealed && state.answer ? state.answer : "\u00a0"}</strong>
          </div>
        </div>
      </div>
    </div>
  );
}
