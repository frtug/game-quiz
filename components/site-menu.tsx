"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { GAMES } from "@/lib/config";

// Hamburger button and slide-in menu: home, the streamer dashboard, and every game.
export function SiteMenu() {
  const [open, setOpen] = useState(false);

  // Close with Escape, and stop the page scrolling behind the open menu.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        className="menu-btn"
        aria-label={open ? "Close menu" : "Open menu"}
        data-tip={open ? "Close menu" : "Site menu: games, dashboard, questions, designer and more"}
        data-tip-below
        aria-expanded={open}
        aria-controls="site-menu"
        onClick={() => setOpen((o) => !o)}
      >
        <span aria-hidden="true" className={`menu-icon${open ? " is-open" : ""}`}>
          <i />
          <i />
          <i />
        </span>
      </button>

      {open &&
        // Rendered in a portal: the header uses backdrop-filter, which would trap a fixed menu inside it.
        createPortal(
          <div className="menu-root">
            <button type="button" className="menu-scrim" aria-label="Close menu" onClick={() => setOpen(false)} />
            <nav id="site-menu" className="menu-panel" aria-label="Site menu">
              <p className="eyebrow">Menu</p>
              <Link href="/" className="menu-link" onClick={() => setOpen(false)}>
                Home
              </Link>
              <Link href="/dashboard" className="menu-link" onClick={() => setOpen(false)}>
                Streamer dashboard
              </Link>
              <Link href="/questions" className="menu-link" onClick={() => setOpen(false)}>
                Question dashboard
              </Link>
              <Link href="/rewards" className="menu-link" onClick={() => setOpen(false)}>
                Rewards
              </Link>
              <Link href="/design" className="menu-link" onClick={() => setOpen(false)}>
                Overlay designer
              </Link>
              <Link href="/donate" className="menu-link" onClick={() => setOpen(false)}>
                Support QuizCast
              </Link>

              <p className="eyebrow menu-sub">Games</p>
              {GAMES.map((g) =>
                g.status === "live" ? (
                  <Link key={g.id} href={`/games/${g.id}`} className="menu-link" onClick={() => setOpen(false)}>
                    {g.name}
                    <span className="menu-tag">Live</span>
                  </Link>
                ) : (
                  <span key={g.id} className="menu-link is-disabled">
                    {g.name}
                    <span className="menu-tag">Soon</span>
                  </span>
                )
              )}
            </nav>
          </div>,
          document.body
        )}
    </>
  );
}
