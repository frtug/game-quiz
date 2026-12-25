"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { fetchDesign, fetchOverlay, isCloud, listGuesses, subscribeDesign, subscribeGuesses, subscribeOverlay } from "@/lib/store";
import type { Guess, OverlayState } from "@/lib/types";
import { DEFAULT_DESIGN, mergeDesign, overlayValues, type OverlayDesign } from "@/lib/design";
import { matchDistance } from "@/lib/scoring";
import { OverlayScene } from "./overlay-scene";

// How long the reveal panel stays on screen once the timer has ended.
const REVEAL_MS = 9000;
// With no chat connected, the answer stays on screen this long, then the overlay clears.
const ANSWER_ONLY_MS = 8000;
// When the answers that did not match fade out, and when the winner pops in (both after the list appears).
const FILTER_AT_MS = 2600;
const WINNER_AT_MS = 3200;

// The five latest chat answers for the question. Each is checked against the answer with fuzzy matching.
// The winner is the matching answer closest to the real answer; on a tie, the one sent first.
function latestAnswers(guesses: Guess[], answer: string | null) {
  const rows = guesses.slice(-5);
  const matchedIds = new Set<string>();
  let winner: Guess | null = null;
  let best = Infinity;
  if (answer) {
    for (const g of rows) {
      const d = matchDistance(g.guess, answer);
      if (d === null) continue;
      matchedIds.add(g.id);
      if (d < best) {
        best = d;
        winner = g;
      }
    }
  }
  return { rows, matchedIds, winner };
}

// Shown once the timer ends: the latest five answers, the ones that did not match fade out,
// and the winner pops in with a celebration.
function RevealPanel({ roundId, answer, guesses }: { roundId: string; answer: string | null; guesses: Guess[] }) {
  const { rows, matchedIds, winner } = latestAnswers(guesses, answer);
  return (
    <div className="overlay-stage" key={roundId}>
      <div className="top3-pop" aria-label="Latest answers">
        <p className="top3-eyebrow">Latest answers</p>
        {rows.length === 0 ? (
          <p className="board-empty">No chat answers for this question</p>
        ) : (
          <ol>
            {rows.map((g, i) => {
              const ok = matchedIds.has(g.id);
              return (
                <li
                  key={g.id}
                  className={`top3-row${ok ? " is-correct" : " is-wrong"}`}
                  style={{ animationDelay: ok ? `${i * 250}ms` : `${i * 250}ms, ${FILTER_AT_MS}ms` }}
                >
                  <span className="top3-name">{g.name}</span>
                  <span className="top3-guess">{g.guess}</span>
                </li>
              );
            })}
          </ol>
        )}
        {winner ? (
          <div className="reveal-winner" style={{ animationDelay: `${WINNER_AT_MS}ms` }}>
            <span className="winner-name">
              <span className="party" aria-hidden="true">🎉</span>
              {winner.name}
              <span className="confetti" aria-hidden="true">
                {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
                  <i key={deg} style={{ "--a": `${deg}deg` } as CSSProperties} />
                ))}
              </span>
            </span>
          </div>
        ) : (
          <div className="reveal-winner reveal-none" style={{ animationDelay: `${WINNER_AT_MS}ms` }}>
            No winner
          </div>
        )}
        {answer && <p className="reveal-answer">Answer: {answer}</p>}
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

  // Remember when the reveal started, so the panel can clear a few seconds later.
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

  // All chat answers for the live question. The reveal panel reads its five latest from these.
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

  // While the question runs, show it with the !quiz instruction.
  // Without a chat connection the overlay shows only the question and the answer: no !quiz prompt and no winner.
  const chatOn = state.chatEnabled !== false;
  if (!shownRevealed) {
    const left = state.status === "running" ? Math.max(0, (state.endAt - now) / 1000) : 0;
    const values = overlayValues(state, { showAnswer: false, timeUp: false, secondsLeft: left, chatOn });
    return <OverlayScene design={design} values={values} leaving={false} />;
  }

  // Timer ended with no chat connected: show the answer for a few seconds, then clear.
  if (!chatOn) {
    const sinceAnswer = revealedAt > 0 ? now - revealedAt : 0;
    if (sinceAnswer > ANSWER_ONLY_MS) return <div className="overlay-empty" />;
    const values = overlayValues(state, { showAnswer: true, timeUp, secondsLeft: 0, chatOn: false });
    return <OverlayScene design={design} values={values} leaving={false} />;
  }

  // Timer ended: the question is gone, and the reveal panel takes over until it clears.
  const sinceReveal = revealedAt > 0 ? now - revealedAt : 0;
  if (sinceReveal > REVEAL_MS) return <div className="overlay-empty" />;
  return <RevealPanel roundId={state.roundId} answer={state.answer} guesses={guesses} />;
}
