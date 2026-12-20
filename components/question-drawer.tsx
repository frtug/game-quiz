"use client";

import { useEffect, useMemo, useState } from "react";
import { QUESTION_KINDS, type Game } from "@/lib/config";
import type { Question } from "@/lib/types";
import { Pager, pageSlice } from "./pager";

const DRAWER_PAGE_SIZE = 8;

type Props = {
  open: boolean;
  onClose: () => void;
  game: Game;
  pool: Question[];
  onPick: (q: Question) => void;
};

// Navigation drawer listing the questions in the current pool. Clicking one starts the quiz from it.
export function QuestionDrawer({ open, onClose, game, pool, onPick }: Props) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return pool;
    return pool.filter((q) => q.answer.toLowerCase().includes(term) || (q.description ?? "").toLowerCase().includes(term));
  }, [pool, search]);

  // Start from the first page whenever the drawer opens or the search changes.
  useEffect(() => setPage(0), [search, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const modeLabel = (id: string) => game.modes.find((m) => m.id === id)?.label ?? id;

  return (
    <div className="drawer">
      <div className="drawer-scrim" onClick={onClose} />
      <aside className="drawer-panel" role="dialog" aria-modal="true" aria-labelledby="questionDrawerTitle">
        <header className="drawer-head">
          <h2 id="questionDrawerTitle">Pick a question</h2>
          <button className="icon-btn" type="button" onClick={onClose} aria-label="Close">×</button>
        </header>
        <div className="drawer-body">
          <input
            type="search"
            className="input"
            placeholder="Search answers or descriptions"
            aria-label="Search questions"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {rows.length === 0 ? (
            <p className="muted">{pool.length ? "No matches." : "No questions match your filters."}</p>
          ) : (
            <ul className="drawer-list">
              {pageSlice(rows, page, DRAWER_PAGE_SIZE).map((q) => (
                <li key={q.id}>
                  <button type="button" className="drawer-item" onClick={() => onPick(q)}>
                    {q.type === "icon" && q.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element -- user-supplied URLs
                      <img className="drawer-thumb" src={q.imageUrl} alt="" />
                    ) : (
                      <span className="drawer-thumb drawer-thumb-text" aria-hidden="true">?</span>
                    )}
                    <span className="drawer-text">
                      <strong>{q.answer}</strong>
                      <span className="muted small">{modeLabel(q.mode)} · {QUESTION_KINDS[q.type].label}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <Pager page={page} size={DRAWER_PAGE_SIZE} total={rows.length} onChange={setPage} noun="questions" />
        </div>
      </aside>
    </div>
  );
}
