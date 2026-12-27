"use client";

import { useEffect, useRef, useState } from "react";
import { fetchOverlay, isCloud, listGuesses, subscribeGuesses, subscribeOverlay } from "@/lib/store";
import type { Guess, OverlayState } from "@/lib/types";
import { designVars, overlayValues, type OverlayDesign } from "@/lib/design";
import type { Badges } from "@/lib/coins";
import { useDesign } from "@/lib/use-design";
import { CoinNotices } from "./coin-notices";
import { OverlayScene } from "./overlay-scene";
import { useBadges } from "./viewer-badge";
import { RevealPanel } from "./reveal-panel";

// How long the reveal panel stays on screen once the timer has ended.
const REVEAL_MS = 9000;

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

// The quiz overlay, plus replies to !coins and !redeem on top of it.
export function OverlayView({ ownerId }: { ownerId: string }) {
  const design = useDesign(ownerId);
  const badges = useBadges(ownerId);
  return (
    <>
      <QuizOverlay ownerId={ownerId} design={design} badges={badges} />
      <CoinNotices ownerId={ownerId} design={design} />
    </>
  );
}

function QuizOverlay({ ownerId, design, badges }: { ownerId: string; design: OverlayDesign; badges: Badges }) {
  const [state, setState] = useState<OverlayState | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [guesses, setGuesses] = useState<Guess[]>([]);
  const [revealedAt, setRevealedAt] = useState(0);
  const poppedRound = useRef<string | null>(null);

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

  // All chat answers for the live question. The reveal panel picks its three from these.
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
      <div className="overlay-stage" style={designVars(design)}>
        <div className="overlay-card overlay-card-compact">
          <header className="overlay-top"><span className="overlay-mode">{state.modeLabel}</span></header>
          <p className="overlay-title">Quiz complete</p>
        </div>
      </div>
    );
  }

  // While the question runs, show it with the !quiz instruction.
  // It looks the same without a chat connection, minus the Auric coins note.
  const chatOn = state.chatEnabled !== false;
  if (!shownRevealed) {
    const left = state.status === "running" ? Math.max(0, (state.endAt - now) / 1000) : 0;
    const values = overlayValues(state, { showAnswer: false, timeUp: false, secondsLeft: left, chatOn });
    return <OverlayScene design={design} values={values} leaving={false} />;
  }

  // Timer ended: the question is gone, and the reveal panel takes over until it clears.
  const sinceReveal = revealedAt > 0 ? now - revealedAt : 0;
  if (sinceReveal > REVEAL_MS) return <div className="overlay-empty" />;
  // A custom template draws its own answer when there is no chat to show.
  if (!chatOn && design.custom.on && design.custom.html.trim()) {
    const values = overlayValues(state, { showAnswer: true, timeUp, secondsLeft: 0, chatOn: false });
    return <OverlayScene design={design} values={values} />;
  }
  return (
    <RevealPanel
      key={state.roundId}
      design={design}
      answer={state.answer}
      image={state.answerImage || (state.kind === "icon" ? state.imageUrl : "")}
      guesses={chatOn ? guesses : null}
      badges={badges}
    />
  );
}
