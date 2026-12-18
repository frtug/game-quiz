"use client";

import { useEffect, useState } from "react";
import { DIFFICULTIES, type QuestionType } from "@/lib/config";
import type { Question } from "@/lib/types";
import { shuffle } from "@/lib/utils";
import { useToast } from "./providers";
import type { QuizSettings } from "./filters-drawer";

type Status = "idle" | "running" | "revealed" | "done";

type Props = {
  active: boolean;
  types: QuestionType[];
  bank: Question[];
  settings: QuizSettings;
  gated: boolean;
  onOpenAuth: () => void;
  onOpenFilters: () => void;
};

const typeLabel = (types: QuestionType[], id: string) => types.find((t) => t.id === id)?.label ?? id;
const typePrompt = (types: QuestionType[], id: string) => types.find((t) => t.id === id)?.prompt ?? "Answer the question";
const diffLabel = (id: string) => DIFFICULTIES.find((d) => d.id === id)?.label ?? id;

export function QuizPlayer({ active, types, bank, settings, gated, onOpenAuth, onOpenFilters }: Props) {
  const toast = useToast();
  const [status, setStatus] = useState<Status>("idle");
  const [queue, setQueue] = useState<Question[]>([]);
  const [index, setIndex] = useState(0);
  const [hintsShown, setHintsShown] = useState(0);
  const [endAt, setEndAt] = useState(0);
  const [left, setLeft] = useState(settings.seconds);
  const [timedOut, setTimedOut] = useState(false);

  const matching = bank.filter((q) => settings.types.includes(q.type) && settings.difficulties.includes(q.difficulty));
  const current = queue[index];
  const hintCount = current?.hints.length ?? 0;

  // Timer: counts down while running; reveals the answer at zero.
  useEffect(() => {
    if (status !== "running") return;
    const tick = () => {
      const remaining = Math.max(0, (endAt - Date.now()) / 1000);
      setLeft(remaining);
      if (remaining <= 0) {
        setTimedOut(true);
        setStatus((s) => (s === "running" ? "revealed" : s));
      }
    };
    tick();
    const id = setInterval(tick, 200);
    return () => clearInterval(id);
  }, [status, endAt]);

  function startQuiz() {
    if (gated) return onOpenAuth();
    if (!matching.length) {
      toast("No questions match your filters. Add questions or widen the filters.", "warn");
      return;
    }
    const list = settings.shuffle ? shuffle([...matching]) : matching;
    beginQuestion(list, 0);
  }

  function beginQuestion(list: Question[], i: number) {
    setQueue(list);
    setIndex(i);
    setHintsShown(0);
    setTimedOut(false);
    setLeft(settings.seconds);
    setEndAt(Date.now() + settings.seconds * 1000);
    setStatus("running");
  }

  function reveal(auto: boolean) {
    setTimedOut(auto);
    setLeft(0);
    setStatus((s) => (s === "running" ? "revealed" : s));
  }

  function nextQuestion() {
    if (index + 1 >= queue.length) {
      setStatus("done");
      return;
    }
    beginQuestion(queue, index + 1);
  }

  function stopQuiz() {
    setStatus("idle");
    setQueue([]);
    setIndex(0);
  }

  function showHint() {
    if (status !== "running" || hintsShown >= hintCount) return;
    setHintsShown((h) => h + 1);
  }

  // Streamer shortcuts; ignored while typing, in a dialog, or on the other tab.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!active || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, select") || document.querySelector("dialog[open]")) return;
      if (document.querySelector(".drawer")) return;
      const key = e.key.toLowerCase();
      if (key === "s" && (status === "idle" || status === "done")) startQuiz();
      else if (key === "h" && status === "running") showHint();
      else if (key === "r" && status === "running") reveal(false);
      else if (e.key === " " && status === "revealed") {
        e.preventDefault();
        nextQuestion();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const showCard = status === "running" || status === "revealed";
  const isLast = index + 1 >= queue.length;

  return (
    <>
      <div className="play-toolbar">
        <span className="progress">
          {status === "running" || status === "revealed"
            ? `Question ${index + 1} of ${queue.length}`
            : status === "done"
              ? "Quiz complete"
              : gated
                ? "Sign in to play"
                : "Ready when you are"}
        </span>
        <button className="btn btn-ghost btn-sm" type="button" onClick={onOpenFilters}>Filters &amp; settings</button>
      </div>

      {gated && (
        <p className="notice">
          Sign in with your Realm Explorer account to load and manage your questions.{" "}
          <button className="btn btn-sm" type="button" onClick={onOpenAuth}>Sign in</button>
        </p>
      )}

      <article className="quiz-card">
        <div className="quiz-head">
          <div className="badges">
            {showCard && current && <span className="badge">{typeLabel(types, current.type)}</span>}
            {showCard && current && <span className="badge badge-soft">{diffLabel(current.difficulty)}</span>}
          </div>
          {showCard && (
            <div
              className={`timer${left <= 10 && status === "running" ? " is-low" : ""}`}
              style={{ ["--p" as string]: (left / settings.seconds).toFixed(4) }}
            >
              <span className="timer-ring" aria-hidden="true" />
              <span className="timer-text">{Math.ceil(left)}s</span>
            </div>
          )}
        </div>

        <div className="quiz-body">
          {status === "idle" && (
            <>
              <p className="q-prompt">One question at a time</p>
              <p className="muted">
                {matching.length
                  ? `${matching.length} question${matching.length === 1 ? "" : "s"} match your filters.`
                  : "No questions match your filters yet."}{" "}
                Press Start to begin.
              </p>
            </>
          )}
          {status === "done" && (
            <>
              <p className="q-prompt">All {queue.length} questions done.</p>
              <p className="muted">Press Play again to run the same filters.</p>
            </>
          )}
          {showCard && current && (
            <>
              <p className="q-prompt">{typePrompt(types, current.type)}</p>
              {current.type === "icon" &&
                (current.imageUrl ? (
                  <div className="q-media">
                    {/* eslint-disable-next-line @next/next/no-img-element -- user-supplied URLs */}
                    <img src={current.imageUrl} alt="Icon to identify" />
                  </div>
                ) : (
                  <div className="q-media q-media-empty">No icon image set for this question</div>
                ))}
              {current.description && <blockquote className="q-desc">{current.description}</blockquote>}
            </>
          )}
        </div>

        {showCard && current && hintsShown > 0 && (
          <ol className="hints">
            {current.hints.slice(0, hintsShown).map((h, i) => (
              <li key={i}>
                <span className="hint-label">Hint {i + 1}</span>
                {h}
              </li>
            ))}
          </ol>
        )}

        {status === "revealed" && current && (
          <div className="answer">
            <span className="label">{timedOut ? "Time's up · Answer" : "Answer"}</span>
            <strong>{current.answer}</strong>
          </div>
        )}

        <div className="quiz-actions">
          {(status === "idle" || status === "done") && (
            <button className="btn btn-primary btn-lg" type="button" onClick={startQuiz} disabled={gated}>
              {status === "done" ? "Play again" : "Start quiz"}
            </button>
          )}
          {status === "running" && hintCount > 0 && (
            <button className="btn" type="button" onClick={showHint} disabled={hintsShown >= hintCount}>
              Show hint ({hintsShown}/{hintCount})
            </button>
          )}
          {status === "running" && (
            <button className="btn" type="button" onClick={() => reveal(false)}>Reveal answer</button>
          )}
          {status === "revealed" && (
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
        Shortcuts: <kbd>S</kbd> start · <kbd>H</kbd> hint · <kbd>R</kbd> reveal · <kbd>Space</kbd> next
      </p>
    </>
  );
}
