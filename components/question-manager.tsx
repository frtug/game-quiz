"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { DIFFICULTIES, QUESTION_KINDS, type Game, type QuestionKind, type Difficulty } from "@/lib/config";
import { deleteQuestion, isCloud, saveQuestion, type AuthUser } from "@/lib/store";
import { libraryEnabled, loadLibrary, type LibraryItem } from "@/lib/library";
import type { Question, QuestionStatus } from "@/lib/types";
import { useToast } from "./providers";
import { Pager, PAGE_SIZE, pageSlice } from "./pager";
import { useConfirm } from "./popup";

type Props = {
  game: Game;
  bank: Question[];
  user: AuthUser;
  ready: boolean;
  onOpenAuth: () => void;
  onChanged: () => Promise<void>;
};

export const STATUS_LABEL: Record<QuestionStatus, string> = {
  pending: "Approval pending",
  approved: "Approved",
  rejected: "Rejected",
};

export function StatusBadge({ status }: { status?: QuestionStatus }) {
  if (!status) return null;
  return <span className={`badge status-${status}`}>{STATUS_LABEL[status]}</span>;
}

export function QuestionManager({ game, bank, user, ready, onOpenAuth, onChanged }: Props) {
  const { ask, dialog: confirmDialog } = useConfirm();
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [modeFilter, setModeFilter] = useState("all");
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState<Question | null | undefined>(undefined); // undefined = closed, null = new
  const dialogRef = useRef<HTMLDialogElement>(null);

  const gated = isCloud && !user;
  // In cloud mode you only manage the questions you created.
  const mine = useMemo(() => (isCloud ? bank.filter((q) => q.ownerId === user?.id) : bank), [bank, user]);

  const modeLabel = (id: string) => game.modes.find((m) => m.id === id)?.label ?? id;
  const diffLabel = (id: string) => DIFFICULTIES.find((d) => d.id === id)?.label ?? id;

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return mine.filter(
      (q) =>
        (modeFilter === "all" || q.mode === modeFilter) &&
        (!term || q.answer.toLowerCase().includes(term) || (q.description ?? "").toLowerCase().includes(term))
    );
  }, [mine, search, modeFilter]);

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (editing !== undefined && !d.open) d.showModal();
    if (editing === undefined && d.open) d.close();
  }, [editing]);

  function openForm(q: Question | null) {
    if (gated) return onOpenAuth();
    setEditing(q);
  }

  async function remove(q: Question) {
    if (!(await ask("Delete this question? This cannot be undone."))) return;
    try {
      await deleteQuestion(q.id);
      toast("Question deleted");
      await onChanged();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Delete failed", "error");
    }
  }

  if (gated) {
    return (
      <section className="gate">
        <h2>Sign in to manage questions</h2>
        <p className="muted">Playing is open to everyone. Managing questions and sending to the overlay needs your account.</p>
        <button className="btn btn-primary" type="button" onClick={onOpenAuth}>Sign in</button>
      </section>
    );
  }

  return (
    <>
      <div className="toolbar">
        <input
          type="search"
          className="input search"
          placeholder="Search answers or descriptions"
          aria-label="Search questions"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(0); }}
        />
        <select className="input select-sm" value={modeFilter} onChange={(e) => { setModeFilter(e.target.value); setPage(0); }} aria-label="Filter by mode">
          <option value="all">All modes</option>
          {game.modes.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
        </select>
        <span className="spacer" />
        <button className="btn btn-primary" type="button" onClick={() => openForm(null)} disabled={!ready}>New question</button>
      </div>

      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th scope="col">Mode</th>
              <th scope="col">Format</th>
              <th scope="col">Answer</th>
              <th scope="col">Difficulty</th>
              <th scope="col">Status</th>
              <th scope="col">Hints</th>
              <th scope="col"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="empty">
                  {mine.length ? "No matches." : "No questions yet. Click New question to add one."}
                </td>
              </tr>
            ) : (
              pageSlice(rows, page, PAGE_SIZE).map((q) => (
                <tr key={q.id}>
                  <td><span className="badge badge-soft">{modeLabel(q.mode)}</span></td>
                  <td>{QUESTION_KINDS[q.type].label}</td>
                  <td>
                    <div className="answer-cell">
                      {q.type === "icon" && q.imageUrl && (
                        // eslint-disable-next-line @next/next/no-img-element -- user-supplied URLs
                        <img className="thumb" src={q.imageUrl} alt="" />
                      )}
                      <div>
                        <strong>{q.answer}</strong>
                        {q.description && <div className="muted small clamp">{q.description}</div>}
                      </div>
                    </div>
                  </td>
                  <td>{diffLabel(q.difficulty)}</td>
                  <td>
                    <StatusBadge status={q.status} />
                    {q.status === "rejected" && q.reviewNote && <div className="muted small clamp">{q.reviewNote}</div>}
                  </td>
                  <td>{q.hints.length}</td>
                  <td className="actions">
                    <button className="btn btn-sm" type="button" onClick={() => openForm(q)}>Edit</button>
                    <button className="btn btn-sm btn-danger" type="button" onClick={() => remove(q)}>Delete</button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <Pager page={page} size={PAGE_SIZE} total={rows.length} onChange={setPage} />

      <dialog ref={dialogRef} className="dialog" onClose={() => setEditing(undefined)}>
        {editing !== undefined && (
          <QuestionForm
            key={editing?.id ?? "new"}
            game={game}
            initial={editing}
            defaultMode={modeFilter !== "all" ? modeFilter : game.modes[0]?.id ?? "perks"}
            onCancel={() => dialogRef.current?.close()}
            onSaved={async (msg) => {
              dialogRef.current?.close();
              toast(msg, "success");
              await onChanged();
            }}
          />
        )}
      </dialog>
      {confirmDialog}
    </>
  );
}

export function QuestionForm({
  game,
  initial,
  defaultMode,
  onCancel,
  onSaved,
}: {
  game: Game;
  initial: Question | null;
  defaultMode: string;
  onCancel: () => void;
  onSaved: (message: string) => Promise<void>;
}) {
  const [mode, setMode] = useState(initial?.mode ?? defaultMode);
  const [type, setType] = useState<QuestionKind>(initial?.type ?? "icon");
  const [difficulty, setDifficulty] = useState<Difficulty>(initial?.difficulty ?? "medium");
  const [answer, setAnswer] = useState(initial?.answer ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [imageUrl, setImageUrl] = useState(initial?.imageUrl ?? "");
  const [hints, setHints] = useState<string[]>([0, 1, 2].map((i) => initial?.hints[i] ?? ""));
  const [library, setLibrary] = useState<LibraryItem[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  useEffect(() => {
    if (!libraryEnabled) return;
    loadLibrary().then(setLibrary).catch((err) => toast(err.message, "warn"));
  }, [toast]);

  const libraryForMode = library.filter((x) => x.mode === mode);

  function pickFromLibrary(name: string) {
    const item = library.find((x) => x.name === name && x.mode === mode);
    if (!item) return;
    setAnswer(item.name);
    setImageUrl(item.image);
    setType("icon");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const cleanAnswer = answer.trim();
    const cleanDesc = description.trim();
    const cleanImage = imageUrl.trim();

    let problem = "";
    if (!cleanAnswer) problem = "Answer is required.";
    else if (type === "explain" && !cleanDesc) problem = "Add the description players will read.";
    else if (type === "icon" && !cleanImage) problem = "Add a picture URL or pick one from the library.";
    else if (cleanImage && !/^https?:\/\//i.test(cleanImage)) problem = "Picture URL must start with http:// or https://.";
    if (problem) return setError(problem);

    setBusy(true);
    try {
      const saved = await saveQuestion({
        id: initial?.id,
        game: game.id,
        mode,
        type,
        answer: cleanAnswer,
        description: cleanDesc,
        imageUrl: cleanImage,
        hints: hints.map((h) => h.trim()).filter(Boolean),
        difficulty,
      });
      await onSaved(
        saved.status === "pending"
          ? "Sent for approval. It shows to everyone once a moderator approves it."
          : initial
            ? "Question updated"
            : "Question added"
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  const noun = game.modes.find((m) => m.id === mode)?.noun ?? "answer";

  return (
    <form className="dialog-body" onSubmit={submit} noValidate>
      <header className="dialog-head">
        <h2>{initial ? "Edit question" : "New question"}</h2>
        <p className="muted small">Players see the question; the answer stays hidden until reveal. New and edited questions are reviewed before everyone can see them.</p>
      </header>

      <div className="form-grid">
        <label className="field">
          <span>Mode</span>
          <select className="input" value={mode} onChange={(e) => setMode(e.target.value)}>
            {game.modes.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Format</span>
          <select className="input" value={type} onChange={(e) => setType(e.target.value as QuestionKind)}>
            {(Object.keys(QUESTION_KINDS) as QuestionKind[]).filter((k) => k !== "question").map((k) => (
              <option key={k} value={k}>{QUESTION_KINDS[k].label}</option>
            ))}
          </select>
        </label>
      </div>

      {libraryEnabled && libraryForMode.length > 0 && (
        <label className="field">
          <span>Pick from picture library</span>
          <select className="input" value="" onChange={(e) => pickFromLibrary(e.target.value)}>
            <option value="">Choose a {noun}…</option>
            {libraryForMode.map((x) => <option key={`${x.mode}-${x.name}`} value={x.name}>{x.name}</option>)}
          </select>
        </label>
      )}

      <label className="field">
        <span>Answer ({noun} name)</span>
        <input className="input" maxLength={80} required value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder={`e.g. ${noun === "perk" ? "Dead Hard" : "The " + noun}`} />
      </label>

      {type === "explain" && (
        <label className="field">
          <span>Description shown to players</span>
          <textarea className="input" rows={3} maxLength={400} value={description} onChange={(e) => setDescription(e.target.value)} placeholder={`Describe the ${noun} without naming it`} />
        </label>
      )}

      {type === "icon" && (
        <label className="field">
          <span>Picture URL</span>
          <input className="input" type="url" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://…" />
          {imageUrl && /^https?:\/\//i.test(imageUrl) && (
            // eslint-disable-next-line @next/next/no-img-element -- user-supplied URLs
            <img className="preview" src={imageUrl} alt="Preview" />
          )}
        </label>
      )}

      <label className="field">
        <span>Difficulty</span>
        <select className="input" value={difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty)}>
          {DIFFICULTIES.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
        </select>
      </label>

      <fieldset className="group">
        <legend>Hints <span className="muted small">(optional, revealed one at a time)</span></legend>
        {hints.map((h, i) => (
          <input
            key={i}
            className="input"
            maxLength={160}
            placeholder={`Hint ${i + 1}`}
            value={h}
            onChange={(e) => setHints(hints.map((x, j) => (j === i ? e.target.value : x)))}
          />
        ))}
      </fieldset>

      {error && <p className="form-error">{error}</p>}

      <footer className="dialog-foot">
        <button className="btn btn-ghost" type="button" onClick={onCancel}>Cancel</button>
        <button className="btn btn-primary" type="submit" disabled={busy}>Save question</button>
      </footer>
    </form>
  );
}
