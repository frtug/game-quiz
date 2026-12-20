"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { GAMES } from "@/lib/config";
import { isCloud, listMyQuestions } from "@/lib/store";
import type { Question } from "@/lib/types";
import { StatusBadge } from "./question-manager";
import { useAuth, useToast } from "./providers";
import { Pager, PAGE_SIZE, pageSlice } from "./pager";

// Profile section: every question this user added, with its approval status.
export function MyQuestions() {
  const { user, ready } = useAuth();
  const toast = useToast();
  const [items, setItems] = useState<Question[] | null>(null);
  const [page, setPage] = useState(0);

  useEffect(() => {
    if (!ready || !user || !isCloud) return;
    listMyQuestions(user)
      .then(setItems)
      .catch((err) => toast(err instanceof Error ? err.message : "Could not load your questions", "error"));
  }, [ready, user, toast]);

  if (!isCloud || !user) return null;

  return (
    <section className="panel my-questions">
      <div className="panel-head">
        <h3>My questions</h3>
        <Link className="btn btn-sm" href="/questions">Add a question</Link>
      </div>
      {items === null ? (
        <p className="muted small">Loading…</p>
      ) : items.length === 0 ? (
        <p className="muted small">You have not added any questions yet.</p>
      ) : (
        <>
        <ul className="review-list">
          {pageSlice(items, page, PAGE_SIZE).map((q) => {
            const game = GAMES.find((g) => g.id === q.game);
            const mode = game?.modes.find((m) => m.id === q.mode)?.label ?? q.mode;
            return (
              <li key={q.id} className="review-item">
                <div className="review-body">
                  <strong>{q.answer}</strong>
                  <div className="muted small">{game?.name ?? q.game} · {mode}</div>
                  {q.status === "rejected" && q.reviewNote && <p className="small">Reason: {q.reviewNote}</p>}
                </div>
                <StatusBadge status={q.status} />
              </li>
            );
          })}
        </ul>
        <Pager page={page} size={PAGE_SIZE} total={items.length} onChange={setPage} noun="questions" />
        </>
      )}
    </section>
  );
}
