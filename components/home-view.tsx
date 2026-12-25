"use client";

import Link from "next/link";
import { useState } from "react";
import { GAMES, type Game } from "@/lib/config";
import { modeArt, useLibrary } from "@/lib/use-library";
import { useAuth } from "./providers";
import { isCloud } from "@/lib/store";
import { GameCover } from "./game-cover";

type Filter = "all" | "live" | "soon";

export function HomeView() {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const library = useLibrary();
  const { user, ready, openAuth } = useAuth();

  const term = query.trim().toLowerCase();
  const matches = (g: Game) => !term || g.name.toLowerCase().includes(term) || g.desc.toLowerCase().includes(term);
  const live = GAMES.filter((g) => g.status === "live" && matches(g));
  const soon = GAMES.filter((g) => g.status === "soon" && matches(g));

  const showLive = filter !== "soon";
  const showSoon = filter !== "live";
  const nothing = (showLive ? live.length : 0) + (showSoon ? soon.length : 0) === 0;

  return (
    <main className="container home">
      <div className="home-orbs" aria-hidden="true"><span /><span /><span /></div>
      <section className="home-top">
        <div className="home-title">
          <p className="eyebrow">Live quiz arcade</p>
          <h1>Quiz your chat, <span className="grad-text">live.</span></h1>
          <p className="muted home-lede">Pick a game, run the quiz on stream, and let chat guess along.</p>
        </div>
        <input
          type="search"
          className="input home-search"
          placeholder="Search games"
          aria-label="Search games"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </section>

      {isCloud && ready && !user && (
        <section className="signup-banner" aria-label="Create an account">
          <div>
            <strong>Start your own quiz tonight.</strong>
            <p className="muted small">Create a free account to go live, save your questions and get your OBS overlay link.</p>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={openAuth}>Create a free account</button>
        </section>
      )}

      <div className="chip-row" role="tablist" aria-label="Filter games">
        {(
          [
            ["all", "All"],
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

      {showLive && live.length > 0 && (
        <section className="home-section">
          <div className="rail-head">
            <h2>Playable now</h2>
            <span className="muted small">{live.length} game{live.length === 1 ? "" : "s"}</span>
          </div>
          <div className="home-grid">
            {live.map((g) => (
              <LiveCard key={g.id} game={g} library={library} />
            ))}
            <Link href="/dashboard" className="live-card cta-card">
              <span className="cta-title">Going live?</span>
              <span className="muted small">Pick a game from the streamer dashboard and copy your OBS overlay link.</span>
              <span className="btn btn-sm cta-btn">Open dashboard →</span>
            </Link>
          </div>
        </section>
      )}

      {showSoon && soon.length > 0 && (
        <section className="home-section">
          <div className="rail-head">
            <h2>Coming soon</h2>
            <span className="muted small">{soon.length} game{soon.length === 1 ? "" : "s"}</span>
          </div>
          <ul className="soon-list">
            {soon.map((g) => (
              <li key={g.id} className="soon-item">
                <span className="soon-top"><span className="soon-name">{g.name}</span><span className="badge">Soon</span></span>
                <span className="muted small">{g.desc}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {nothing && <p className="muted empty-note">No games match “{query}”.</p>}
    </main>
  );
}

function LiveCard({ game, library }: { game: Game; library: ReturnType<typeof useLibrary> }) {
  const art = game.modes.map((m) => modeArt(library, m.id)).filter(Boolean).slice(0, 3);
  return (
    <article className="live-card" style={{ ["--accent" as string]: game.accent }}>
      <span className="live-badge"><span className="live-dot" aria-hidden="true" />Live</span>
      <Link href={`/games/${game.id}`} className="live-art" aria-label={`Play ${game.name}`}>
        {art.length === 0 && <GameCover id={game.id} />}
        {art.map((src, i) => (
          // eslint-disable-next-line @next/next/no-img-element -- official CDN URLs
          <img key={src} src={src} alt="" className={`art-${i}`} />
        ))}
        <span className="live-short">{game.short}</span>
      </Link>
      <div className="live-body">
        <h3>{game.name}</h3>
        <p className="muted small">{game.desc}</p>
        <div className="quick-modes">
          {game.modes.map((m) => (
            <Link key={m.id} href={`/games/${game.id}?mode=${m.id}`} className="quick-pill">
              {m.label}
            </Link>
          ))}
        </div>
      </div>
      <Link className="btn btn-primary btn-sm live-play" href={`/games/${game.id}`}>
        Play
      </Link>
    </article>
  );
}
