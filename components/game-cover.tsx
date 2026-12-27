"use client";

import { useState, type CSSProperties } from "react";
import type { Game } from "@/lib/config";
import type { LibraryItem } from "@/lib/library";
import { modeArt } from "@/lib/use-library";

// The picture area of a game card: the game's short name set large on its own colour. On top of that go
// official portraits (Dead by Daylight) or public/covers/<id>.jpg, when the publisher has given permission.
export function GameTile({ game, library }: { game: Game; library: LibraryItem[] }) {
  const art = game.modes.map((m) => modeArt(library, m.id)).filter(Boolean).slice(0, 3);
  // Long names break onto one line per word; the size then follows the longest line.
  const lines = game.short.length > 8 ? game.short.split(" ") : [game.short];
  const longest = Math.max(...lines.map((l) => l.length));
  return (
    <span className={`game-tile${art.length ? " has-art" : ""}`} style={{ "--accent": game.accent, "--chars": longest } as CSSProperties}>
      <span className="game-tile-name">{lines.map((l) => <span key={l}>{l}</span>)}</span>
      {art.length > 0
        ? art.map((src, i) => (
            // eslint-disable-next-line @next/next/no-img-element -- official CDN URLs
            <img key={src} src={src} alt="" className={`art-${i}`} />
          ))
        : <GameCover id={game.id} />}
    </span>
  );
}

function GameCover({ id }: { id: string }) {
  // Hidden until it has loaded, so a game without a cover never shows a broken picture.
  const [loaded, setLoaded] = useState(false);
  return (
    // eslint-disable-next-line @next/next/no-img-element -- local files, one per game
    <img
      className="game-cover"
      src={`/covers/${id}.jpg`}
      alt=""
      hidden={!loaded}
      ref={(el) => { if (el?.complete && el.naturalWidth) setLoaded(true); }}
      onLoad={() => setLoaded(true)}
    />
  );
}
