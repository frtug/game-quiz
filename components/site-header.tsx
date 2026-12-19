import Link from "next/link";
import type { ReactNode } from "react";
import { AccountButton } from "./account-button";
import { SiteMenu } from "./site-menu";
import { ObsCopy } from "./obs-copy";

export function SiteHeader({ crumbs }: { crumbs?: ReactNode }) {
  return (
    <header className="topbar">
      <SiteMenu />
      <Link className="brand" href="/">
        <span className="brand-mark">GQ</span>
        <span>Game Quiz</span>
      </Link>
      {crumbs}
      <div className="topbar-actions">
        <ObsCopy />
        <AccountButton />
      </div>
    </header>
  );
}
