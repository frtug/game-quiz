"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { GAMES, type Game } from "@/lib/config";
import { listQuestions } from "@/lib/store";
import { modeArt, useLibrary } from "@/lib/use-library";
import { useAuth } from "./providers";
import { GameCover } from "./game-cover";


// Streamer dashboard: pick a game to go live and see how many questions each game has.
// The OBS link lives in the top bar (copy icon), so it is not repeated here.
export function DashboardView() {
  const { user, ready } = useAuth();
  const library = useLibrary();
  const [counts, setCounts] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!ready) return;
    let active = true;
    GAMES.filter((g) => g.status === "live").forEach((g) => {
      listQuestions(g.id)
        .then((qs) => active && setCounts((c) => ({ ...c, [g.id]: qs.length })))
        .catch(() => {});
    });
    return () => {
      active = false;
    };
  }, [ready, user?.id]);

  return (
    <main className="container dash">
      <section className="home-top">
        <div className="home-title">
          <p className="eyebrow">Streamer dashboard</p>
          <h1>Pick a game and go live.</h1>
        </div>
      </section>

      <section className="home-section">
        <div className="rail-head">
          <h2>Games</h2>
          <span className="muted small">{GAMES.length} games</span>
        </div>
        <ol className="go-live-steps" aria-label="How going live works">
          <li><strong>Pick a game</strong><span className="muted small">Choose the quiz you want to run.</span></li>
          <li><strong>Add the overlay</strong><span className="muted small">Copy your OBS link (icon at the top) as a 1920 × 1080 Browser Source.</span></li>
          <li><strong>Start the quiz</strong><span className="muted small">Chat guesses along, and the overlay updates live.</span></li>
        </ol>
        <div className="dash-grid">
          {GAMES.map((g) => (
            <DashGame key={g.id} game={g} library={library} count={counts[g.id]} />
          ))}
        </div>
      </section>
    </main>
  );
}

function DashGame({ game, library, count }: { game: Game; library: ReturnType<typeof useLibrary>; count: number | undefined }) {
  const live = game.status === "live";
  const art = game.modes.map((m) => modeArt(library, m.id)).filter(Boolean).slice(0, 3);
  return (
    <article className={`dash-card${live ? "" : " is-disabled"}`} style={{ ["--accent" as string]: game.accent }}>
      <div className="dash-art">
        {art.length === 0 && <GameCover id={game.id} />}
        {art.map((src, i) => (
          // eslint-disable-next-line @next/next/no-img-element -- official CDN URLs
          <img key={src} src={src} alt="" className={`art-${i}`} />
        ))}
        <span>{game.short}</span>
      </div>
      <div className="dash-body">
        <h3>{game.name}</h3>
        <p className="muted small">{game.desc}</p>
        {live ? (
          <>
            <p className="small muted">{count === undefined ? "\u00a0" : `${count} question${count === 1 ? "" : "s"} in the bank`}</p>
            <div className="quick-modes">
              {game.modes.map((m) => (
                <Link key={m.id} href={`/games/${game.id}?mode=${m.id}`} className="quick-pill">
                  {m.label}
                </Link>
              ))}
            </div>
            <Link className="btn btn-primary btn-sm" href={`/games/${game.id}`}>Go live</Link>
          </>
        ) : (
          <span className="badge">Coming soon</span>
        )}
      </div>
    </article>
  );
}
