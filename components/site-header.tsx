import Link from "next/link";
import type { ReactNode } from "react";
import { ProfileMenu } from "./profile-menu";
import { SiteMenu } from "./site-menu";
import { ObsCopy } from "./obs-copy";

export function SiteHeader({ crumbs }: { crumbs?: ReactNode }) {
  return (
    <header className="topbar">
      <SiteMenu />
      <Link className="brand" href="/">
        <span className="brand-mark">QC</span>
        <span>QuizCast</span>
      </Link>
      {crumbs}
      <div className="topbar-actions">
        <Link href="/questions" className="btn btn-ghost icon-btn" aria-label="Question dashboard" data-tip="Add questions and review submissions" data-tip-below>
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3" />
            <path d="M12 17h.01" />
          </svg>
        </Link>
        <Link href="/donate" className="btn btn-ghost icon-btn icon-btn-donate" aria-label="Support QuizCast" data-tip="Support QuizCast" data-tip-below>
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21.3l7.8-7.8 1-1.1a5.5 5.5 0 0 0 0-7.8z" />
          </svg>
        </Link>
        <ObsCopy />
        <ProfileMenu />
      </div>
    </header>
  );
}
