import Link from "next/link";
import { GAMES } from "@/lib/config";
import { SiteHeader } from "@/components/site-header";

export default function HomePage() {
  return (
    <>
      <SiteHeader />
      <main className="container">
        <section className="page-head">
          <div>
            <p className="eyebrow">Stream tools</p>
            <h1>Choose a game</h1>
            <p className="muted">Pick a game to run a live quiz or manage its question bank.</p>
          </div>
        </section>
        <section className="grid">
          {GAMES.map((game) => {
            const live = game.status === "live";
            return (
              <article
                key={game.id}
                className={`game-card${live ? "" : " is-disabled"}`}
                style={{ ["--accent" as string]: game.accent }}
              >
                <div className="game-art">
                  <span>{game.short}</span>
                </div>
                <div className="game-body">
                  <h2>{game.name}</h2>
                  <p className="muted">{game.desc}</p>
                </div>
                <footer className="game-foot">
                  {live ? (
                    <Link className="btn btn-primary btn-sm" href={`/games/${game.id}`}>Open</Link>
                  ) : (
                    <span className="badge">Coming soon</span>
                  )}
                </footer>
              </article>
            );
          })}
        </section>
      </main>
    </>
  );
}
