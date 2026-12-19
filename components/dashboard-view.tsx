"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { GAMES, type Game } from "@/lib/config";
import { isCloud, listQuestions } from "@/lib/store";
import { modeArt, useLibrary } from "@/lib/use-library";
import { useAuth, useToast } from "./providers";

// Streamer dashboard: pick a game to go live, see its question bank, and copy the overlay link.
export function DashboardView() {
  const { user, ready, openAuth } = useAuth();
  const toast = useToast();
  const library = useLibrary();
  const [origin, setOrigin] = useState("");
  const [counts, setCounts] = useState<Record<string, number>>({});

  useEffect(() => setOrigin(window.location.origin), []);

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

  const overlayUrl = user ? `${origin}/overlay/${user.id}` : "";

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
          <span className="muted small">Starting a quiz sends it to your overlay when you are signed in</span>
        </div>
        <div className="dash-grid">
          {GAMES.map((g) => (
            <DashGame key={g.id} game={g} library={library} count={counts[g.id]} />
          ))}
        </div>
      </section>

      <section className="home-section">
        <div className="rail-head">
          <h2>OBS overlay</h2>
        </div>
        <div className="panel dash-overlay">
          {!isCloud && <p className="muted small">The overlay needs Supabase configured. Players can still run the quiz here.</p>}
          {isCloud && !user && (
            <>
              <p className="muted small">Sign in to get your overlay link. Playing does not need an account.</p>
              <button className="btn btn-primary btn-sm" type="button" onClick={openAuth}>Sign in</button>
            </>
          )}
          {isCloud && user && (
            <>
              <p className="muted small">
                Add this link to OBS as a Browser Source (1920 × 1080). It goes live as soon as you start a quiz.
              </p>
              <div className="copy-row">
                <input className="input small" readOnly value={overlayUrl} aria-label="Overlay URL" onFocus={(e) => e.currentTarget.select()} />
                <button
                  className="btn btn-sm"
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(overlayUrl);
                    toast("Overlay URL copied", "success");
                  }}
                >
                  Copy
                </button>
              </div>
            </>
          )}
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
