"use client";

import { useEffect, useState } from "react";
import { fetchOverlay, isCloud, listGuesses, subscribeGuesses, subscribeOverlay } from "@/lib/store";
import { CHAT_CTA, designVars } from "@/lib/design";
import { useAutoUpdate } from "@/lib/use-auto-update";
import { useDesign } from "@/lib/use-design";
import { COINS_CORRECT, COINS_WRONG, formatCoins, signedCoins, type ScoreRow } from "@/lib/scoring";
import type { Guess, OverlayState } from "@/lib/types";
import { ChatCta } from "./overlay-scene";
import { loadBoard, type Badges } from "@/lib/coins";
import { NO_BADGES, useBadges, ViewerBadge } from "./viewer-badge";
import { ShopList } from "./rewards-view";
import { EmptyState } from "./empty-state";

// Loads the streamer's scores and refreshes them whenever a guess changes.
function useScores(ownerId: string): { rows: ScoreRow[]; badges: Badges } {
  const [board, setBoard] = useState<{ rows: ScoreRow[]; badges: Badges }>({ rows: [], badges: NO_BADGES });
  useEffect(() => {
    if (!isCloud) return;
    let active = true;
    const load = () =>
      loadBoard(ownerId)
        .then((b) => active && setBoard(b))
        .catch(() => {});
    load();
    const unsubscribe = subscribeGuesses(ownerId, load);
    return () => {
      active = false;
      unsubscribe();
    };
  }, [ownerId]);
  return board;
}

// Makes the page transparent for an OBS Browser Source.
function useOverlayPage() {
  useAutoUpdate();
  useEffect(() => {
    document.documentElement.classList.add("is-overlay");
    return () => document.documentElement.classList.remove("is-overlay");
  }, []);
}

// Top three players by Auric coins. Shows on stream all the time.
export function Top3Overlay({ ownerId }: { ownerId: string }) {
  useOverlayPage();
  const { rows: all, badges } = useScores(ownerId);
  const rows = all.slice(0, 3);
  const design = useDesign(ownerId);
  if (!isCloud) return <div className="overlay-note">Overlay needs Supabase configured.</div>;
  return (
    <div className="board board-top3" aria-label="Top 3 players" style={designVars(design)}>
      <p className="board-eyebrow">Top 3 <span>Auric coins</span></p>
      {rows.length === 0 && <p className="board-empty">No coins won yet</p>}
      <ol>
        {rows.map((r, i) => (
          <li key={r.name} className={`board-rank-${i + 1}`}>
            <span className="board-pos">{i + 1}</span>
            <span className="board-name"><ViewerBadge badge={badges.get(r.name)} />{r.name}</span>
            <span className="board-points">{formatCoins(r.coins)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

// Right-side panel: who answered the live question, and the Auric coins each answer won or lost.
export function AnswersOverlay({ ownerId }: { ownerId: string }) {
  useOverlayPage();
  const design = useDesign(ownerId);
  const [state, setState] = useState<OverlayState | null>(null);
  const [guesses, setGuesses] = useState<Guess[]>([]);
  const badges = useBadges(ownerId, state?.roundId ?? "", guesses);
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

  // Coins appear once the question is scored. The newest 12 entries are shown.
  const coinsFor = (g: Guess) => g.coins ?? (g.correct ? COINS_CORRECT : 0);
  const shown = [...guesses].reverse().slice(0, 12);
  return (
    <aside className="board board-answers" aria-label="Chat answers" style={designVars(design)}>
      <p className="board-eyebrow">Chat answers</p>
      <ul>
        {shown.map((g) => (
          <li key={g.id} className={g.correct ? "is-correct" : ""}>
            <span className="board-name"><ViewerBadge badge={badges.get(g.name)} />{g.name}</span>
            <span className="board-guess">{g.guess}</span>
            {coinsFor(g) !== 0 && <span className="board-points">{signedCoins(coinsFor(g))}</span>}
          </li>
        ))}
      </ul>
      {state.status === "running" && state.endAt > now && state.chatEnabled !== false && (
        <p className="overlay-cta"><span><ChatCta text={CHAT_CTA} /></span></p>
      )}
    </aside>
  );
}

// Public scoreboard: everyone who has Auric coins from this streamer.
export function ScoreboardView({ ownerId }: { ownerId: string }) {
  const { rows, badges } = useScores(ownerId);
  if (!isCloud) return <EmptyState icon="!" title="Scoreboard unavailable" body="The scoreboard needs Supabase to be configured." />;
  return (
    <main className="container board-page">
      <h1>Scoreboard</h1>
      <p className="muted">Everyone who answers a question correctly in chat wins {formatCoins(COINS_CORRECT)} Auric coins. Each wrong answer costs {formatCoins(-COINS_WRONG)}, and totals never drop below zero.</p>
      {rows.length === 0 ? (
        <EmptyState icon="?" title="No coins won yet" body="Answer a question in chat to get on the board." />
      ) : (
        <table className="board-table">
          <thead>
            <tr><th>#</th><th>Name</th><th>Questions</th><th>Auric coins</th></tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.name} className={i < 3 ? `board-rank-${i + 1}` : ""}>
                <td>{i + 1}</td>
                <td><ViewerBadge badge={badges.get(r.name)} />{r.name}</td>
                <td>{r.rounds}</td>
                <td>{formatCoins(r.coins)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <ShopList ownerId={ownerId} />
    </main>
  );
}
