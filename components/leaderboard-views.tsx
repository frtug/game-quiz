"use client";

import { useEffect, useState } from "react";
import { fetchOverlay, isCloud, listCorrectAnswers, listGuesses, subscribeGuesses, subscribeOverlay } from "@/lib/store";
import { CHAT_CTA, designVars } from "@/lib/design";
import { useDesign } from "@/lib/use-design";
import { leaderboard, POINTS_PER_CORRECT, type ScoreRow } from "@/lib/scoring";
import type { Guess, OverlayState } from "@/lib/types";
import { ChatCta } from "./overlay-scene";
import { EmptyState } from "./empty-state";

// Loads the streamer's scores and refreshes them whenever a guess changes.
function useScores(ownerId: string): ScoreRow[] {
  const [rows, setRows] = useState<ScoreRow[]>([]);
  useEffect(() => {
    if (!isCloud) return;
    let active = true;
    const load = () =>
      listCorrectAnswers(ownerId)
        .then((answers) => active && setRows(leaderboard(answers)))
        .catch(() => {});
    load();
    const unsubscribe = subscribeGuesses(ownerId, load);
    return () => {
      active = false;
      unsubscribe();
    };
  }, [ownerId]);
  return rows;
}

// Makes the page transparent for an OBS Browser Source.
function useOverlayPage() {
  useEffect(() => {
    document.documentElement.classList.add("is-overlay");
    return () => document.documentElement.classList.remove("is-overlay");
  }, []);
}

// Top three players by points. Shows on stream all the time.
export function Top3Overlay({ ownerId }: { ownerId: string }) {
  useOverlayPage();
  const rows = useScores(ownerId).slice(0, 3);
  const design = useDesign(ownerId);
  if (!isCloud) return <div className="overlay-note">Overlay needs Supabase configured.</div>;
  return (
    <div className="board board-top3" aria-label="Top 3 players" style={designVars(design)}>
      <p className="board-eyebrow">Top 3</p>
      {rows.length === 0 && <p className="board-empty">No points yet</p>}
      <ol>
        {rows.map((r, i) => (
          <li key={r.name} className={`board-rank-${i + 1}`}>
            <span className="board-pos">{i + 1}</span>
            <span className="board-name">{r.name}</span>
            <span className="board-points">{r.points} pts</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

// Right-side panel: who answered the live question, and who was awarded points.
export function AnswersOverlay({ ownerId }: { ownerId: string }) {
  useOverlayPage();
  const design = useDesign(ownerId);
  const [state, setState] = useState<OverlayState | null>(null);
  const [guesses, setGuesses] = useState<Guess[]>([]);
  // The timer can end while the quiz page is in the background, so the panel checks the clock itself.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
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

  useEffect(() => {
    if (!isCloud || !state?.roundId) return setGuesses([]);
    let active = true;
    const load = () =>
      listGuesses(ownerId, state.roundId)
        .then((rows) => active && setGuesses(rows))
        .catch(() => {});
    load();
    const unsubscribe = subscribeGuesses(ownerId, load);
    return () => {
      active = false;
      unsubscribe();
    };
  }, [ownerId, state?.roundId]);

  if (!isCloud) return <div className="overlay-note">Overlay needs Supabase configured.</div>;
  if (!state || (state.status !== "running" && state.status !== "revealed")) return <div className="overlay-empty" />;

  // Only the first correct answer from each person earns points; the newest 12 entries are shown.
  const awarded = new Set<string>();
  const firstCorrect = new Set<string>();
  for (const g of guesses) {
    if (g.correct && !firstCorrect.has(g.name)) {
      firstCorrect.add(g.name);
      awarded.add(g.id);
    }
  }
  const shown = [...guesses].reverse().slice(0, 12);
  return (
    <aside className="board board-answers" aria-label="Chat answers" style={designVars(design)}>
      <p className="board-eyebrow">Chat answers</p>
      <ul>
        {shown.map((g) => (
          <li key={g.id} className={g.correct ? "is-correct" : ""}>
            <span className="board-name">{g.name}</span>
            <span className="board-guess">{g.guess}</span>
            {awarded.has(g.id) && <span className="board-points">+{POINTS_PER_CORRECT}</span>}
          </li>
        ))}
      </ul>
      {state.status === "running" && state.endAt > now && state.chatEnabled !== false && (
        <p className="overlay-cta"><span><ChatCta text={CHAT_CTA} /></span></p>
      )}
    </aside>
  );
}

// Public scoreboard: everyone who has earned points for this streamer.
export function ScoreboardView({ ownerId }: { ownerId: string }) {
  const rows = useScores(ownerId);
  if (!isCloud) return <EmptyState icon="!" title="Scoreboard unavailable" body="The scoreboard needs Supabase to be configured." />;
  return (
    <main className="container board-page">
      <h1>Scoreboard</h1>
      <p className="muted">{POINTS_PER_CORRECT} points for each correct chat answer. One award per person per question. Wrong answers cost nothing.</p>
      {rows.length === 0 ? (
        <EmptyState icon="?" title="No points yet" body="Answer a question in chat to get on the board." />
      ) : (
        <table className="board-table">
          <thead>
            <tr><th>#</th><th>Name</th><th>Questions</th><th>Points</th></tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.name} className={i < 3 ? `board-rank-${i + 1}` : ""}>
                <td>{i + 1}</td>
                <td>{r.name}</td>
                <td>{r.rounds}</td>
                <td>{r.points}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}
