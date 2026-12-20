"use client";

import { useCallback, useEffect, useState } from "react";
import { GAMES, type Game } from "@/lib/config";
import { getMyRole, listPendingQuestions, reviewQuestion, isCloud, type ModeratorRole } from "@/lib/store";
import type { Question } from "@/lib/types";
import { QuestionForm, STATUS_LABEL } from "./question-manager";
import { useAuth, useToast } from "./providers";
import { Pager, PAGE_SIZE, pageSlice } from "./pager";
import { EmptyState } from "./empty-state";

// Question dashboard: any signed-in user can add questions; admins and managers review the queue.
export function QuestionsDashboard() {
  const { user, ready, openAuth } = useAuth();
  const toast = useToast();
  const liveGames = GAMES.filter((g) => g.status === "live");
  const [gameId, setGameId] = useState(liveGames[0]?.id ?? "");
  const [formKey, setFormKey] = useState(0);
  const [role, setRole] = useState<ModeratorRole>(null);
  const [queue, setQueue] = useState<Question[] | null>(null);

  const game: Game | undefined = liveGames.find((g) => g.id === gameId);

  const loadQueue = useCallback(async () => {
    try {
      setQueue(await listPendingQuestions());
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not load the review queue", "error");
    }
  }, [toast]);

  useEffect(() => {
    if (!ready || !user || !isCloud) return;
    getMyRole(user)
      .then((r) => {
        setRole(r);
        if (r) loadQueue();
      })
      .catch(() => setRole(null));
  }, [ready, user, loadQueue]);

  if (!isCloud) {
    return <Shell><EmptyState icon="🧩" title="Question dashboard is not set up here" body="The question dashboard needs Supabase configured. Playing works without one." /></Shell>;
  }
  if (ready && !user) {
    return (
      <Shell>
        <section className="gate">
          <h2>Sign in to add questions</h2>
          <p className="muted">Questions you add are checked by a moderator before everyone can see them.</p>
          <button className="btn btn-primary" type="button" onClick={openAuth}>Sign in</button>
        </section>
      </Shell>
    );
  }

  return (
    <Shell>
      <section className="panel">
        <div className="panel-head">
          <h2>Add a question</h2>
        </div>
        <label className="field">
          <span>Game</span>
          <select className="input" value={gameId} onChange={(e) => { setGameId(e.target.value); setFormKey((k) => k + 1); }}>
            {liveGames.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </label>
        {game && (
          <QuestionForm
            key={`${game.id}-${formKey}`}
            game={game}
            initial={null}
            defaultMode={game.modes[0]?.id ?? "perks"}
            onCancel={() => setFormKey((k) => k + 1)}
            onSaved={async (msg) => {
              toast(msg, "success");
              setFormKey((k) => k + 1);
            }}
          />
        )}
        <p className="muted small">Your questions appear in your <a href="/account">profile</a> with their approval status.</p>
      </section>

      {role && (
        <section className="panel">
          <div className="panel-head">
            <h2>Review queue</h2>
            <span className="badge badge-soft">{role === "admin" ? "Admin" : "Manager"}</span>
          </div>
          <ReviewQueue queue={queue} onChanged={loadQueue} />
        </section>
      )}
    </Shell>
  );
}

function ReviewQueue({ queue, onChanged }: { queue: Question[] | null; onChanged: () => Promise<void> }) {
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [page, setPage] = useState(0);

  async function decide(q: Question, status: "approved" | "rejected") {
    let note = "";
    if (status === "rejected") {
      const answer = window.prompt("Reason for rejecting (shown to the person who added it, optional):", "");
      if (answer === null) return; // cancelled
      note = answer;
    }
    setBusy(q.id);
    try {
      await reviewQuestion(q.id, status, note);
      toast(status === "approved" ? "Approved. It is now visible to everyone." : "Rejected", "success");
      await onChanged();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not save the decision", "error");
    } finally {
      setBusy(null);
    }
  }

  if (queue === null) return <p className="muted">Loading…</p>;
  if (queue.length === 0) return <p className="muted">Nothing waiting for review.</p>;

  return (
    <>
    <ul className="review-list">
      {pageSlice(queue, page, PAGE_SIZE).map((q) => {
        const gameName = GAMES.find((g) => g.id === q.game)?.name ?? q.game;
        const modeLabel = GAMES.find((g) => g.id === q.game)?.modes.find((m) => m.id === q.mode)?.label ?? q.mode;
        return (
          <li key={q.id} className="review-item">
            {q.type === "icon" && q.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element -- user-supplied URLs
              <img className="thumb" src={q.imageUrl} alt="" />
            )}
            <div className="review-body">
              <strong>{q.answer}</strong>
              <div className="muted small">{gameName} · {modeLabel} · {q.type === "icon" ? "Picture" : "Description"} · {q.difficulty}</div>
              {q.description && <p className="small">{q.description}</p>}
              {q.hints.length > 0 && <p className="muted small">Hints: {q.hints.join(" · ")}</p>}
            </div>
            <div className="review-actions">
              <button className="btn btn-sm btn-ok" type="button" disabled={busy === q.id} onClick={() => decide(q, "approved")}>Approve</button>
              <button className="btn btn-sm btn-danger" type="button" disabled={busy === q.id} onClick={() => decide(q, "rejected")}>Reject</button>
            </div>
          </li>
        );
      })}
    </ul>
      <Pager page={page} size={PAGE_SIZE} total={queue.length} onChange={setPage} noun="questions waiting" />
    </>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="container questions-page">
      <p className="eyebrow">Question dashboard</p>
      <h1>Add questions</h1>
      <p className="muted">
        Add questions for the quiz. {STATUS_LABEL.pending} until an admin or manager approves them; then everyone can play them.
      </p>
      <div className="questions-grid">{children}</div>
    </main>
  );
}
