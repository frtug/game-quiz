"use client";

import { useEffect, useMemo, useState } from "react";
import { listGuesses, setGuessCorrect, subscribeGuesses } from "@/lib/store";
import type { Guess } from "@/lib/types";
import { useToast } from "./providers";

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

type Props = {
  enabled: boolean;
  ownerId: string | null;
  roundId: string;
  answer: string | null;
};

// Host panel: guesses sent from /guess/<your-id> for the live question.
export function GuessFeed({ enabled, ownerId, roundId, answer }: Props) {
  const toast = useToast();
  const [guesses, setGuesses] = useState<Guess[]>([]);

  useEffect(() => {
    if (!enabled || !ownerId || !roundId) {
      setGuesses([]);
      return;
    }
    let active = true;
    const load = () =>
      listGuesses(ownerId, roundId)
        .then((rows) => active && setGuesses(rows))
        .catch(() => {});
    load();
    const unsubscribe = subscribeGuesses(ownerId, load);
    return () => {
      active = false;
      unsubscribe();
    };
  }, [enabled, ownerId, roundId]);

  const matches = useMemo(() => {
    const target = answer ? norm(answer) : "";
    return new Set(guesses.filter((g) => target && norm(g.guess) === target).map((g) => g.id));
  }, [guesses, answer]);

  if (!enabled) return null;

  async function toggle(g: Guess) {
    try {
      await setGuessCorrect(g.id, !g.correct);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not update guess", "error");
    }
  }

  return (
    <div className="panel guess-panel">
      <div className="panel-head">
        <h3>Chat guesses</h3>
        <span className="badge badge-soft">{guesses.length}</span>
      </div>
      {!roundId ? (
        <p className="muted small">Guesses appear here once a question is live.</p>
      ) : guesses.length === 0 ? (
        <p className="muted small">No guesses yet. Share your guess link with chat.</p>
      ) : (
        <ul className="guess-list">
          {guesses.map((g) => (
            <li key={g.id} className={`guess-item${g.correct ? " is-correct" : ""}`}>
              <div>
                <strong>{g.name}</strong>
                <span className="guess-text">{g.guess}</span>
                {matches.has(g.id) && <span className="badge badge-ok">matches</span>}
              </div>
              <button className={`btn btn-sm${g.correct ? " btn-ok" : ""}`} type="button" onClick={() => toggle(g)}>
                {g.correct ? "Correct ✓" : "Mark correct"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
