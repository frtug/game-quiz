import Link from "next/link";
import type { ReactNode } from "react";
import { AccountButton } from "./account-button";

export function SiteHeader({ crumbs }: { crumbs?: ReactNode }) {
  return (
    <header className="topbar">
      <Link className="brand" href="/">
        <span className="brand-mark">GQ</span>
        <span>Game Quiz</span>
      </Link>
      {crumbs}
      <div className="topbar-actions">
        <AccountButton />
      </div>
    </header>
  );
}
