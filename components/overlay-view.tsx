"use client";

import { useEffect, useRef, useState } from "react";
import { fetchDesign, fetchOverlay, isCloud, listGuesses, subscribeDesign, subscribeGuesses, subscribeOverlay } from "@/lib/store";
import type { Guess, OverlayState } from "@/lib/types";
import { DEFAULT_DESIGN, mergeDesign, overlayValues, type OverlayDesign } from "@/lib/design";
import { OverlayScene } from "./overlay-scene";

// Transparent page for an OBS Browser Source. Shows nothing while the quiz is idle.
// How long the revealed answer stays on screen before the overlay pops out.
const ANSWER_VISIBLE_MS = 3000;
// Length of the pop-out animation before the overlay is cleared (matches CSS).
const LEAVE_MS = 400;
// How long the top chat answers stay on screen after the question has cleared.
const POP_MS = 7000;

// Up to three players for the question: correct answers first, then the rest, each in the order they answered.
function topAnswers(guesses: Guess[]): Guess[] {
  const seen = new Set<string>();
  const ordered = [...guesses.filter((g) => g.correct), ...guesses.filter((g) => !g.correct)];
  const out: Guess[] = [];
  for (const g of ordered) {
    if (seen.has(g.name)) continue;
    seen.add(g.name);
    out.push(g);
    if (out.length === 3) break;
  }
  return out;
}

// Top chat answers after the question clears. Each row pops in one after another.
function Top3Pop({ rows }: { rows: Guess[] }) {
  return (
    <div className="overlay-stage">
      <div className="top3-pop" aria-label="Chat answers">
        <p className="top3-eyebrow">Chat answers</p>
        <ol>
          {rows.map((g, i) => (
            <li key={g.id} className={`top3-row${g.correct ? " is-correct" : ""}`} style={{ animationDelay: `${i * 350}ms` }}>
              <span className="top3-pos">{i + 1}</span>
              <span className="top3-name">{g.name}</span>
              <span className="top3-guess">{g.guess}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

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
  const [guesses, setGuesses] = useState<Guess[]>([]);
  const [revealedAt, setRevealedAt] = useState(0);
  const poppedRound = useRef<string | null>(null);
  const [design, setDesign] = useState<OverlayDesign>(DEFAULT_DESIGN);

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

  // The streamer's design: loaded once, then updated live when they save it in the designer.
  useEffect(() => {
    if (!isCloud) return;
    let active = true;
    fetchDesign(ownerId).then((d) => active && setDesign(mergeDesign(d))).catch(() => {});
    const unsubscribe = subscribeDesign(ownerId, (d) => setDesign(mergeDesign(d)));
    return () => {
      active = false;
      unsubscribe();
    };
  }, [ownerId]);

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

  // All chat answers for the live question. The winner and the top answers are read from these.
  useEffect(() => {
    if (!isCloud || !state?.roundId) return setGuesses([]);
    let active = true;
    const load = () =>
      listGuesses(ownerId, state.roundId)
        .then((rows) => active && setGuesses(rows))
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

  // Sequence after a reveal: answer and winner show, the question clears, then the top chat answers pop in.
  const winner = guesses.find((g) => g.correct) ?? null;
  const top = topAnswers(guesses);
  const sinceReveal = shownRevealed && revealedAt > 0 ? now - revealedAt : 0;
  const leaving = sinceReveal > ANSWER_VISIBLE_MS;
  if (sinceReveal > ANSWER_VISIBLE_MS + LEAVE_MS) {
    if (top.length === 0 || sinceReveal > ANSWER_VISIBLE_MS + LEAVE_MS + POP_MS) return <div className="overlay-empty" />;
    return <Top3Pop key={state.roundId} rows={top} />;
  }

  const left = state.status === "running" ? Math.max(0, (state.endAt - now) / 1000) : 0;
  const values = overlayValues(state, { winner: winner?.name, showAnswer: shownRevealed && !!state.answer, timeUp: timeUp, secondsLeft: left });
  return <OverlayScene design={design} values={values} leaving={leaving} />;
}
