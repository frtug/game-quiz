"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { DIFFICULTIES, type Game, type QuestionType } from "@/lib/config";
import { deleteQuestion, saveQuestion } from "@/lib/store";
import type { Question } from "@/lib/types";
import { useToast } from "./providers";

type Props = {
  game: Game;
  types: QuestionType[];
  bank: Question[];
  gated: boolean;
  onOpenAuth: () => void;
  onChanged: () => Promise<void>;
};

export function QuestionManager({ game, types, bank, gated, onOpenAuth, onChanged }: Props) {
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Question | null | undefined>(undefined); // undefined = closed, null = new
  const dialogRef = useRef<HTMLDialogElement>(null);

  const typeLabel = (id: string) => types.find((t) => t.id === id)?.label ?? id;
  const diffLabel = (id: string) => DIFFICULTIES.find((d) => d.id === id)?.label ?? id;

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return bank;
    return bank.filter(
      (q) => q.answer.toLowerCase().includes(term) || (q.description ?? "").toLowerCase().includes(term)
    );
  }, [bank, search]);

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
    if (!confirm("Delete this question? This cannot be undone.")) return;
    try {
      await deleteQuestion(q.id);
      toast("Question deleted");
      await onChanged();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Delete failed", "error");
    }
  }

  return (
    <>
      <div className="toolbar">
        <input
          type="search"
          className="input"
          placeholder="Search answers or descriptions"
          aria-label="Search questions"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <span className="spacer" />
        <button className="btn btn-primary" type="button" onClick={() => openForm(null)}>New question</button>
      </div>

      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th scope="col">Type</th>
              <th scope="col">Answer</th>
              <th scope="col">Difficulty</th>
              <th scope="col">Hints</th>
              <th scope="col"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="empty">
                  {gated
                    ? "Sign in to see your questions."
                    : bank.length
                      ? "No matches."
                      : "No questions yet. Click New question to add one."}
                </td>
              </tr>
            ) : (
              rows.map((q) => (
                <tr key={q.id}>
                  <td><span className="badge">{typeLabel(q.type)}</span></td>
                  <td>
                    <strong>{q.answer}</strong>
                    {q.description && <div className="muted small clamp">{q.description}</div>}
                  </td>
                  <td>{diffLabel(q.difficulty)}</td>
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

      <dialog ref={dialogRef} className="dialog" onClose={() => setEditing(undefined)}>
        {editing !== undefined && (
          <QuestionForm
            key={editing?.id ?? "new"}
            game={game}
            types={types}
            initial={editing}
            onCancel={() => dialogRef.current?.close()}
            onSaved={async (msg) => {
              dialogRef.current?.close();
              toast(msg, "success");
              await onChanged();
            }}
          />
        )}
      </dialog>
    </>
  );
}

function QuestionForm({
  game,
  types,
  initial,
  onCancel,
  onSaved,
}: {
  game: Game;
  types: QuestionType[];
  initial: Question | null;
  onCancel: () => void;
  onSaved: (message: string) => Promise<void>;
}) {
  const [type, setType] = useState(initial?.type ?? types[0]?.id ?? "");
  const [difficulty, setDifficulty] = useState(initial?.difficulty ?? "medium");
  const [answer, setAnswer] = useState(initial?.answer ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [imageUrl, setImageUrl] = useState(initial?.imageUrl ?? "");
  const [hints, setHints] = useState<string[]>([0, 1, 2].map((i) => initial?.hints[i] ?? ""));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const cleanAnswer = answer.trim();
    const cleanDesc = description.trim();
    const cleanImage = imageUrl.trim();

    let problem = "";
    if (!cleanAnswer) problem = "Answer is required.";
    else if (type === "explain" && !cleanDesc) problem = "Add the explanation players will read.";
    else if (type === "icon" && !cleanImage) problem = "Add an icon image URL.";
    else if (cleanImage && !/^https?:\/\//i.test(cleanImage)) problem = "Image URL must start with http:// or https://.";
    if (problem) return setError(problem);

    setBusy(true);
    try {
      await saveQuestion({
        id: initial?.id,
        game: game.id,
        type,
        answer: cleanAnswer,
        description: cleanDesc,
        imageUrl: cleanImage,
        hints: hints.map((h) => h.trim()).filter(Boolean),
        difficulty: difficulty as Question["difficulty"],
      });
      await onSaved(initial ? "Question updated" : "Question added");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="dialog-body" onSubmit={submit} noValidate>
      <header className="dialog-head">
        <h2>{initial ? "Edit question" : "New question"}</h2>
        <p className="muted small">Players see the question; the answer stays hidden until reveal.</p>
      </header>

      <div className="form-grid">
        <label className="field">
          <span>Type</span>
          <select className="input" value={type} onChange={(e) => setType(e.target.value)}>
            {types.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Difficulty</span>
          <select className="input" value={difficulty} onChange={(e) => setDifficulty(e.target.value as Question["difficulty"])}>
            {DIFFICULTIES.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
          </select>
        </label>
      </div>

      <label className="field">
        <span>Answer</span>
        <input className="input" maxLength={80} required value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="e.g. Dead Hard" />
      </label>

      {type === "explain" && (
        <label className="field">
          <span>Explanation shown to players</span>
          <textarea className="input" rows={3} maxLength={400} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe the perk without naming it" />
        </label>
      )}

      {type === "icon" && (
        <label className="field">
          <span>Icon image URL</span>
          <input className="input" type="url" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://…" />
        </label>
      )}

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
