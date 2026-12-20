"use client";

import { useEffect, useState } from "react";
import { DIFFICULTIES, QUESTION_KINDS, hintUnlockAt, type Game, type GameMode } from "@/lib/config";
import type { Question, OverlayState } from "@/lib/types";
import { shuffle } from "@/lib/utils";
import { findArt, useLibrary } from "@/lib/use-library";
import { useToast } from "./providers";
import type { QuizSettings } from "./filters-drawer";
import { Pager, pageSlice } from "./pager";

// Question cards per page in the pick-a-question slider.
const PICK_PAGE_SIZE = 6;

type Status = "idle" | "running" | "revealed" | "done";
type PlayState = {
  status: Status;
  queue: Question[];
  index: number;
  roundId: string;
  hintsShown: number;
  endAt: number;
  timedOut: boolean;
  left: number;
};
const INITIAL: PlayState = { status: "idle", queue: [], index: 0, roundId: "", hintsShown: 0, endAt: 0, timedOut: false, left: 0 };

type Props = {
  game: Game;
  mode: GameMode | null; // null = all modes
  bank: Question[];
  settings: QuizSettings;
  sendToOverlay: boolean;
  publish: (state: OverlayState) => Promise<void>;
  onRound: (round: { roundId: string; answer: string | null }) => void;
  active: boolean;
  onOpenFilters: () => void;
};

const HINT_SLOTS = [0, 1, 2];

// How many hints should be showing after `elapsed` seconds of a `seconds`-long question.
function hintsDue(elapsed: number, total: number, seconds: number) {
  let due = 0;
  for (let i = 0; i < total; i++) {
    if (elapsed >= hintUnlockAt(i, seconds)) due++;
  }
  return due;
}

export function QuizPlayer({ game, mode, bank, settings, sendToOverlay, publish, onRound, active, onOpenFilters }: Props) {
  const toast = useToast();
  const [ps, setPs] = useState<PlayState>(INITIAL);

  const pool = bank.filter(
    (q) =>
      (!mode || q.mode === mode.id) &&
      settings.types.includes(q.type) &&
      settings.difficulties.includes(q.difficulty)
  );
  const current = ps.queue[ps.index];
  const library = useLibrary();
  // Official picture of the answer, shown only once it is revealed.
  const answerArt = ps.status === "revealed" && current ? findArt(library, current.answer) : "";
  // The overlay gets the answer from the start of the round so it can reveal it when time runs out.
  const overlayArt = (ps.status === "running" || ps.status === "revealed") && current ? findArt(library, current.answer) : "";
  const hintCount = current?.hints.length ?? 0;
  const showCard = ps.status === "running" || ps.status === "revealed";
  const isLast = ps.index + 1 >= ps.queue.length;
  const elapsed = ps.status === "running" ? settings.seconds - ps.left : 0;
  const nextHintIn =
    ps.status === "running" && ps.hintsShown < hintCount
      ? Math.max(0, Math.ceil(hintUnlockAt(ps.hintsShown, settings.seconds) - elapsed))
      : null;

  // Timer: counts down, unlocks hints on schedule, and reveals the answer at zero.
  useEffect(() => {
    if (ps.status !== "running") return;
    const total = ps.queue[ps.index]?.hints.length ?? 0;
    const tick = () => {
      const remaining = Math.max(0, (ps.endAt - Date.now()) / 1000);
      const due = hintsDue(settings.seconds - remaining, total, settings.seconds);
      if (remaining <= 0) {
        setPs((p) => (p.status === "running" ? { ...p, status: "revealed", timedOut: true, left: 0, hintsShown: Math.max(p.hintsShown, due) } : p));
      } else {
        setPs((p) => (p.status === "running" ? { ...p, left: remaining, hintsShown: Math.max(p.hintsShown, due) } : p));
      }
    };
    tick();
    const id = setInterval(tick, 200);
    return () => clearInterval(id);
  }, [ps.status, ps.endAt, ps.index, ps.queue, settings.seconds]);

  // Tell the parent which round is live, so chat guesses can be matched to it.
  useEffect(() => {
    onRound({
      roundId: ps.roundId,
      answer: ps.status === "running" || ps.status === "revealed" ? current?.answer ?? null : null,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ps.roundId, ps.status, ps.index]);

  // Mirror the quiz to the OBS overlay whenever something discrete changes.
  useEffect(() => {
    if (!sendToOverlay) return;
    publish(buildOverlayState(ps, game, mode, settings.seconds, overlayArt)).catch((err) =>
      toast(err instanceof Error ? err.message : "Could not update overlay", "error")
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- publish only on discrete changes
  }, [sendToOverlay, ps.status, ps.index, ps.hintsShown, ps.endAt, ps.timedOut]);

  function begin(list: Question[], index: number) {
    setPs({
      status: "running",
      queue: list,
      index,
      roundId: `${Date.now()}-${index}`,
      hintsShown: 0,
      endAt: Date.now() + settings.seconds * 1000,
      timedOut: false,
      left: settings.seconds,
    });
  }

  function startQuiz() {
    if (!pool.length) {
      toast("No questions match these filters. Add questions or widen the filters.", "warn");
      return;
    }
    begin(settings.shuffle ? shuffle([...pool]) : pool, 0);
  }

  // Start from one chosen question. The rest of the pool follows in the usual order (shuffled or not).
  function startFrom(q: Question) {
    const idx = pool.findIndex((x) => x.id === q.id);
    if (idx < 0) return;
    if (settings.shuffle) {
      begin([q, ...shuffle(pool.filter((x) => x.id !== q.id))], 0);
    } else {
      begin([...pool.slice(idx), ...pool.slice(0, idx)], 0);
    }
  }

  function reveal(auto: boolean) {
    setPs((p) => (p.status === "running" ? { ...p, status: "revealed", timedOut: auto, left: 0 } : p));
  }

  function nextQuestion() {
    if (ps.index + 1 >= ps.queue.length) {
      setPs((p) => ({ ...p, status: "done" }));
      return;
    }
    begin(ps.queue, ps.index + 1);
  }

  function stopQuiz() {
    setPs(INITIAL);
  }

  // Streamer shortcuts. Ignored while typing, in a dialog, or on the other tab.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!active || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, select") || document.querySelector("dialog[open], .drawer")) return;
      const key = e.key.toLowerCase();
      if (key === "s" && (ps.status === "idle" || ps.status === "done")) startQuiz();
      else if (key === "r" && ps.status === "running") reveal(false);
      else if (e.key === " " && ps.status === "revealed") {
        e.preventDefault();
        nextQuestion();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const pct = settings.seconds ? Math.max(0, Math.min(1, ps.left / settings.seconds)) : 0;
  const scopeName = mode ? mode.label : game.name;

  return (
    <div className="stage">
      <div className="play-toolbar">
        <span className="progress">
          {ps.status === "running" || ps.status === "revealed"
            ? `Question ${ps.index + 1} of ${ps.queue.length}`
            : ps.status === "done"
              ? "Quiz complete"
              : `${pool.length} question${pool.length === 1 ? "" : "s"} ready · ${scopeName}`}
        </span>
        <button className="btn btn-ghost btn-sm" type="button" onClick={onOpenFilters}>Filters &amp; settings</button>
      </div>

      {(ps.status === "idle" || ps.status === "done") && pool.length > 0 && (
        <PickSlider pool={pool} onPick={startFrom} />
      )}

      <article className="quiz-card">
        <div className="quiz-head">
          <div className="badges">
            {showCard && current && <span className="badge">{QUESTION_KINDS[current.type].label}</span>}
            {showCard && current && (
              <span className="badge badge-soft">{DIFFICULTIES.find((d) => d.id === current.difficulty)?.label}</span>
            )}
          </div>
          {showCard && (
            <div
              className={`timer${ps.left <= 10 && ps.status === "running" ? " is-low" : ""}`}
              style={{ ["--p" as string]: pct.toFixed(4) }}
            >
              <span className="timer-ring" aria-hidden="true" />
              <span className="timer-text">{Math.ceil(ps.left)}s</span>
            </div>
          )}
        </div>

        <div className="quiz-body" key={`${ps.index}-${ps.queue.length}`}>
          {ps.status === "idle" && (
            <>
              <p className="eyebrow">{scopeName}</p>
              <p className="q-prompt">One question at a time</p>
              <p className="muted">
                {pool.length
                  ? `${pool.length} question${pool.length === 1 ? "" : "s"} match your filters.`
                  : "No questions match your filters yet."}{" "}
                Press Start to begin.
              </p>
            </>
          )}
          {ps.status === "done" && (
            <>
              <p className="q-prompt">All {ps.queue.length} questions done.</p>
              <p className="muted">Press Play again to run the same filters.</p>
            </>
          )}
          {showCard && current && (
            <>
              <p className="q-prompt">{QUESTION_KINDS[current.type].prompt(game.modes.find((m) => m.id === current.mode)?.noun ?? "answer")}</p>
              {current.type === "icon" &&
                (current.imageUrl ? (
                  <div className="q-media">
                    {/* eslint-disable-next-line @next/next/no-img-element -- user-supplied URLs */}
                    <img src={current.imageUrl} alt="Picture to identify" />
                  </div>
                ) : (
                  <div className="q-media q-media-empty">No picture set for this question</div>
                ))}
              {current.description && <blockquote className="q-desc">{current.description}</blockquote>}
            </>
          )}
        </div>

        <ol className="hints" aria-live="polite">
          {HINT_SLOTS.map((i) => {
            const text = showCard ? current?.hints[i] : undefined;
            const shown = !!text && i < ps.hintsShown;
            const locked = !!text && !shown;
            const unlockAt = Math.round(hintUnlockAt(i, settings.seconds));
            return (
              <li key={i} className={`hint-slot${shown ? " is-shown" : ""}${locked ? " is-locked" : ""}${!text ? " is-empty" : ""}`}>
                {/* Scratch-card layer: covers the hint on unlock, then peels away. Mounts only once per reveal. */}
                {shown && <span className="scratch-layer" aria-hidden="true" />}
                <span className="hint-label">Hint {i + 1}</span>
                <span className="hint-text">{shown ? text : locked ? `Unlocks at ${unlockAt}s` : ""}</span>
              </li>
            );
          })}
        </ol>

        <p className="hint-next muted small">
          {nextHintIn !== null ? `Next hint in ${nextHintIn}s` : "\u00a0"}
        </p>

        <div className={`answer${ps.status === "revealed" && current ? " is-visible" : ""}`} aria-live="polite">
          {answerArt && (
            // eslint-disable-next-line @next/next/no-img-element -- official CDN URLs
            <img className="answer-art" src={answerArt} alt="" />
          )}
          <span className="label">{ps.timedOut ? "Time's up · Answer" : "Answer"}</span>
          <strong>{ps.status === "revealed" && current ? current.answer : "\u00a0"}</strong>
        </div>

        <div className="quiz-actions">
          {(ps.status === "idle" || ps.status === "done") && (
            <button className="btn btn-primary btn-lg" type="button" onClick={startQuiz} disabled={!pool.length}>
              {ps.status === "done" ? "Play again" : "Start quiz"}
            </button>
          )}
          {ps.status === "running" && (
            <button className="btn" type="button" onClick={() => reveal(false)}>Reveal answer</button>
          )}
          {ps.status === "revealed" && (
            <button className="btn btn-primary" type="button" onClick={nextQuestion}>
              {isLast ? "Finish quiz" : "Next question"}
            </button>
          )}
          {showCard && (
            <button className="btn btn-ghost" type="button" onClick={stopQuiz}>End quiz</button>
          )}
        </div>
      </article>

      <p className="shortcuts muted small">
        <kbd>S</kbd> start · <kbd>R</kbd> reveal · <kbd>Space</kbd> next
      </p>
    </div>
  );
}

function buildOverlayState(ps: PlayState, game: Game, mode: GameMode | null, seconds: number, answerImage: string): OverlayState {
  const q = ps.queue[ps.index];
  const live = (ps.status === "running" || ps.status === "revealed") && !!q;
  const noun = q ? game.modes.find((m) => m.id === q.mode)?.noun ?? "answer" : "answer";
  return {
    status: ps.status === "running" ? "running" : ps.status === "revealed" ? "revealed" : ps.status === "done" ? "done" : "idle",
    roundId: live ? ps.roundId : "",
    game: game.id,
    modeLabel: mode?.label ?? "All",
    index: ps.index,
    total: ps.queue.length,
    kind: live ? q.type : null,
    prompt: live ? QUESTION_KINDS[q.type].prompt(noun) : "",
    description: live ? q.description : "",
    imageUrl: live ? q.imageUrl : "",
    hints: live ? q.hints.slice(0, ps.hintsShown) : [],
    seconds,
    endAt: ps.status === "running" ? ps.endAt : 0,
    timedOut: ps.timedOut,
    answer: (ps.status === "running" || ps.status === "revealed") && q ? q.answer : null,
    answerImage,
    updatedAt: Date.now(),
  };
}

// Slider of questions to choose from. Clicking one starts the quiz from that question.
function PickSlider({ pool, onPick }: { pool: Question[]; onPick: (q: Question) => void }) {
  const [page, setPage] = useState(0);
  const shown = pageSlice(pool, page, PICK_PAGE_SIZE);
  return (
    <section className="pick-slider" aria-label="Pick a question to start from">
      <div className="pick-head">
        <span className="eyebrow">Or pick a question to start from</span>
      </div>
      <div className="pick-track">
        {shown.map((q) => (
          <button key={q.id} type="button" className="pick-card" onClick={() => onPick(q)} title={`Start from: ${q.answer}`}>
            {q.type === "icon" && q.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- user-supplied URLs
              <img className="pick-thumb" src={q.imageUrl} alt="" />
            ) : (
              <span className="pick-thumb pick-thumb-text">{q.description ? q.description.slice(0, 60) : "?"}</span>
            )}
            <span className="pick-answer">{q.answer}</span>
          </button>
        ))}
      </div>
      <Pager page={page} size={PICK_PAGE_SIZE} total={pool.length} onChange={setPage} noun="questions" />
    </section>
  );
}
