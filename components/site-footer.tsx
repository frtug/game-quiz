"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isCloud } from "@/lib/store";
import { useAuth } from "./providers";

// Site-wide footer with the support and sign-up calls to action. Hidden on the OBS overlay page,
// which is a browser source and must stay clean on stream.
export function SiteFooter() {
  const pathname = usePathname();
  const { user, ready, openAuth } = useAuth();
  if (pathname?.startsWith("/overlay")) return null;

  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="site-footer-brand">
          <strong>QuizCast</strong>
          <span className="muted small">Free live quiz for game streamers.</span>
        </div>
        <nav className="site-footer-links" aria-label="Footer">
          <Link href="/">Games</Link>
          <Link href="/dashboard">Go live</Link>
          <Link href="/questions">Add questions</Link>
          <Link href="/donate">Donate</Link>
        </nav>
        <div className="site-footer-cta">
          {isCloud && ready && !user && (
            <button type="button" className="btn btn-sm" onClick={openAuth}>Create a free account</button>
          )}
          <Link href="/donate" className="btn btn-primary btn-sm" data-tip="QuizCast is free. A tip keeps new games and questions coming.">Support this page</Link>
        </div>
      </div>
    </footer>
  );
}
