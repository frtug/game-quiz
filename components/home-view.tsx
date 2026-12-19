"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { GAMES, type Game } from "@/lib/config";
import { modeArt, useLibrary } from "@/lib/use-library";

type Filter = "all" | "live" | "soon";

export function HomeView() {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  const games = useMemo(() => {
    const term = query.trim().toLowerCase();
    return GAMES.filter(
      (g) =>
        (filter === "all" || (filter === "live" ? g.status === "live" : g.status === "soon")) &&
        (!term || g.name.toLowerCase().includes(term) || g.desc.toLowerCase().includes(term))
    );
  }, [query, filter]);

  const live = GAMES.filter((g) => g.status === "live");

  return (
    <main className="container home">
      <section className="home-hero">
        <div>
          <p className="eyebrow">Live quiz arcade</p>
          <h1>Play a quiz. Run it on stream.</h1>
          <p className="muted">
            Pick a game and a mode, then go. Players guess along in one question at a time. Streamers can send the quiz straight to their OBS overlay.
          </p>
        </div>
        <div className="home-search">
          <input
            type="search"
            className="input"
            placeholder="Search games"
            aria-label="Search games"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </section>

      <div className="chip-row" role="tablist" aria-label="Filter games">
        {(
          [
            ["all", "All games"],
            ["live", "Playable now"],
            ["soon", "Coming soon"],
          ] as [Filter, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            role="tab"
            aria-selected={filter === id}
            className={`mode-chip${filter === id ? " is-active" : ""}`}
            onClick={() => setFilter(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {filter !== "soon" && !query && (
        <section className="rail-section">
          <div className="rail-head">
            <h2>Trending now</h2>
            <span className="muted small">{live.length} playable</span>
          </div>
          <div className="card-row">
            {live.map((g) => (
              <FeaturedCard key={g.id} game={g} />
            ))}
          </div>
        </section>
      )}

      <section className="rail-section">
        <div className="rail-head">
          <h2>{filter === "soon" ? "Coming soon" : "All games"}</h2>
          <span className="muted small">{games.length} shown</span>
        </div>
        {games.length === 0 ? (
          <p className="muted empty-note">No games match “{query}”.</p>
        ) : (
          <div className="grid">
            {games.map((g) => (
              <GameCard key={g.id} game={g} />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

function FeaturedCard({ game }: { game: Game }) {
  return (
    <Link href={`/games/${game.id}`} className="featured" style={{ ["--accent" as string]: game.accent }}>
      <span className="featured-tag">{game.short}</span>
      <span className="featured-name">{game.name}</span>
      <span className="featured-desc">{game.desc}</span>
      <span className="featured-cta">Play now →</span>
    </Link>
  );
}

function GameCard({ game }: { game: Game }) {
  const live = game.status === "live";
  const library = useLibrary();
  const art = game.modes.map((m) => modeArt(library, m.id)).filter(Boolean).slice(0, 3);
  return (
    <article className={`game-card${live ? "" : " is-disabled"}`} style={{ ["--accent" as string]: game.accent }}>
      <div className="game-art">
        {art.map((src, i) => (
          // eslint-disable-next-line @next/next/no-img-element -- official CDN URLs
          <img key={src} src={src} alt="" className={`art-${i}`} />
        ))}
        <span>{game.short}</span>
      </div>
      <div className="game-body">
        <h2>{game.name}</h2>
        <p className="muted">{game.desc}</p>
        {live && game.modes.length > 0 && (
          <div className="quick-modes">
            {game.modes.map((m) => (
              <Link key={m.id} href={`/games/${game.id}?mode=${m.id}`} className="quick-pill">
                {m.label}
              </Link>
            ))}
          </div>
        )}
      </div>
      <footer className="game-foot">
        {live ? (
          <Link className="btn btn-primary btn-sm" href={`/games/${game.id}`}>Play</Link>
        ) : (
          <span className="badge">Coming soon</span>
        )}
      </footer>
    </article>
  );
}
