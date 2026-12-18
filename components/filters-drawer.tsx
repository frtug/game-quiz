"use client";

import { DIFFICULTIES, QUESTION_KINDS, QUIZ_DEFAULTS, type QuestionKind } from "@/lib/config";
import { useToast } from "./providers";

export type QuizSettings = {
  seconds: number;
  shuffle: boolean;
  types: string[];
  difficulties: string[];
};

type Props = {
  open: boolean;
  onClose: () => void;
  settings: QuizSettings;
  defaults: QuizSettings;
  onChange: (next: QuizSettings) => void;
};

function toggle(list: string[], value: string, on: boolean) {
  const set = new Set(list);
  on ? set.add(value) : set.delete(value);
  return [...set];
}

export function FiltersDrawer({ open, onClose, settings, defaults, onChange }: Props) {
  const toast = useToast();
  if (!open) return null;
  const kinds = Object.keys(QUESTION_KINDS) as QuestionKind[];

  return (
    <div className="drawer">
      <div className="drawer-scrim" onClick={onClose} />
      <aside className="drawer-panel" role="dialog" aria-modal="true" aria-labelledby="drawerTitle">
        <header className="drawer-head">
          <h2 id="drawerTitle">Filters &amp; settings</h2>
          <button className="icon-btn" type="button" onClick={onClose} aria-label="Close">×</button>
        </header>
        <div className="drawer-body">
          <fieldset className="group">
            <legend>Question format</legend>
            <div className="checks">
              {kinds.map((k) => (
                <label key={k} className="check">
                  <input
                    type="checkbox"
                    checked={settings.types.includes(k)}
                    onChange={(e) => onChange({ ...settings, types: toggle(settings.types, k, e.target.checked) })}
                  />
                  <span>{QUESTION_KINDS[k].label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="group">
            <legend>Difficulty</legend>
            <div className="checks">
              {DIFFICULTIES.map((d) => (
                <label key={d.id} className="check">
                  <input
                    type="checkbox"
                    checked={settings.difficulties.includes(d.id)}
                    onChange={(e) => onChange({ ...settings, difficulties: toggle(settings.difficulties, d.id, e.target.checked) })}
                  />
                  <span>{d.label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="group">
            <legend>Quiz behaviour</legend>
            <label className="field">
              <span>Seconds per question</span>
              <input
                type="number"
                className="input"
                min={10}
                max={600}
                step={5}
                value={settings.seconds}
                onChange={(e) =>
                  onChange({ ...settings, seconds: Math.min(600, Math.max(10, Number(e.target.value) || QUIZ_DEFAULTS.seconds)) })
                }
              />
              <small className="muted">The answer is revealed automatically when time runs out.</small>
            </label>
            <label className="switch">
              <input type="checkbox" checked={settings.shuffle} onChange={(e) => onChange({ ...settings, shuffle: e.target.checked })} />
              <span>Shuffle question order</span>
            </label>
          </fieldset>
        </div>
        <footer className="drawer-foot">
          <button
            className="btn btn-ghost"
            type="button"
            onClick={() => {
              onChange({ ...defaults });
              toast("Filters reset to defaults");
            }}
          >
            Reset defaults
          </button>
          <button className="btn btn-primary" type="button" onClick={onClose}>Done</button>
        </footer>
      </aside>
    </div>
  );
}
