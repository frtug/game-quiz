"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { DEFAULT_DESIGN, PLACEHOLDERS, PRESETS, mergeDesign, type OverlayDesign, type OverlayValues } from "@/lib/design";
import { fetchDesign, isCloud, saveDesign } from "@/lib/store";
import { OverlayScene } from "./overlay-scene";
import { useAuth, useToast } from "./providers";

type Path = string;
const get = (d: OverlayDesign, path: Path): unknown => path.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown>)?.[k], d);
function setIn(d: OverlayDesign, path: Path, value: unknown): OverlayDesign {
  const copy = structuredClone(d) as unknown as Record<string, unknown>;
  const keys = path.split(".");
  let o = copy;
  keys.slice(0, -1).forEach((k) => (o = o[k] as Record<string, unknown>));
  o[keys[keys.length - 1]] = value;
  return copy as unknown as OverlayDesign;
}

// A sample quiz state for the preview (matches the designer sample).
const SAMPLE: OverlayValues = {
  eyebrow: "Perks · 3 / 10", index: 3, total: 10, mode: "Perks", kind: "Guess from description",
  prompt: "Which perk matches this description?",
  description: "Champion of Light activates while you're holding a Flashlight. When shining it, you move faster.",
  image: "", hint1: "Starts with a D", hint2: "", hint3: "",
  hint1_status: "shown", hint2_status: "locked", hint3_status: "locked",
  timer: 29, timer_pct: 29, winner: "Viewer got it", answer: "", answer_label: "Answer", answer_image: "", seconds: 100,
};
const SAMPLE_REVEALED: OverlayValues = { ...SAMPLE, answer: "Dead Hard" };

const TABS = ["Layout", "Background", "Text", "Hints", "Timer & answer", "Custom HTML & CSS"] as const;
type Tab = (typeof TABS)[number];

export function DesignEditor() {
  const { user, ready, openAuth } = useAuth();
  const toast = useToast();
  const [draft, setDraft] = useState<OverlayDesign>(DEFAULT_DESIGN);
  const [saved, setSaved] = useState<OverlayDesign>(DEFAULT_DESIGN);
  const [tab, setTab] = useState<Tab>("Layout");
  const [revealed, setRevealed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [importText, setImportText] = useState("");
  const [showImport, setShowImport] = useState(false);
  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(saved), [draft, saved]);

  useEffect(() => {
    if (!ready || !user || !isCloud) return;
    fetchDesign(user.id)
      .then((d) => {
        const m = mergeDesign(d);
        setDraft(m);
        setSaved(m);
      })
      .catch((err) => toast(err instanceof Error ? err.message : "Could not load your design", "error"));
  }, [ready, user, toast]);

  function update(path: Path, value: unknown) {
    setDraft((d) => setIn(d, path, value));
  }

  async function save() {
    if (!user) return openAuth();
    setBusy(true);
    try {
      await saveDesign(user, draft);
      setSaved(draft);
      toast("Design saved. Your OBS overlay updates within a second.", "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not save", "error");
    } finally {
      setBusy(false);
    }
  }

  function applyPreset(key: string) {
    const p = PRESETS[key];
    if (!p) return;
    setDraft((d) => ({ ...d, ...p.patch, bg: { ...d.bg, ...p.patch.bg }, border: { ...d.border, ...p.patch.border } }));
  }

  function importJson() {
    try {
      setDraft(mergeDesign(JSON.parse(importText)));
      setShowImport(false);
      setImportText("");
      toast("Design imported. Save to publish it.", "success");
    } catch {
      toast("That is not valid design JSON.", "error");
    }
  }

  async function exportJson() {
    const text = JSON.stringify(draft, null, 2);
    try {
      await navigator.clipboard.writeText(text);
      toast("Design JSON copied", "success");
    } catch {
      toast("Could not copy. Select the JSON in the Design JSON box instead.", "warn");
    }
  }

  if (!isCloud) {
    return <main className="container"><p className="muted">The overlay designer needs Supabase configured.</p></main>;
  }
  if (ready && !user) {
    return (
      <main className="container">
        <section className="gate">
          <h2>Sign in to design your overlay</h2>
          <p className="muted">Your design is saved to your account and shown on your OBS overlay.</p>
          <button className="btn btn-primary" type="button" onClick={openAuth}>Sign in</button>
        </section>
      </main>
    );
  }

  return (
    <main className="design-page">
      <div className="design-top">
        <div>
          <p className="eyebrow">Overlay designer</p>
          <h1>Design your OBS overlay</h1>
        </div>
        <div className="design-actions">
          <label className="design-preset">
            <span className="muted small">Preset</span>
            <select className="input select-sm" defaultValue="" onChange={(e) => { applyPreset(e.target.value); e.target.value = ""; }}>
              <option value="">Choose…</option>
              {Object.entries(PRESETS).map(([k, p]) => <option key={k} value={k}>{p.label}</option>)}
            </select>
          </label>
          <button className="btn btn-sm" type="button" onClick={() => setDraft(DEFAULT_DESIGN)}>Reset</button>
          <button className="btn btn-sm" type="button" onClick={exportJson}>Copy JSON</button>
          <button className="btn btn-sm" type="button" onClick={() => setShowImport((v) => !v)}>Import JSON</button>
          <button className="btn btn-primary btn-sm" type="button" onClick={save} disabled={busy || !dirty}>
            {dirty ? "Save design" : "Saved"}
          </button>
        </div>
      </div>

      {showImport && (
        <div className="panel design-import">
          <textarea className="input" rows={6} value={importText} onChange={(e) => setImportText(e.target.value)} placeholder="Paste design JSON here" />
          <div className="design-actions">
            <button className="btn btn-sm" type="button" onClick={() => setShowImport(false)}>Cancel</button>
            <button className="btn btn-primary btn-sm" type="button" onClick={importJson} disabled={!importText.trim()}>Load into editor</button>
          </div>
        </div>
      )}

      <div className="design-grid">
        <aside className="design-controls">
          <div className="tabs design-tabs" role="tablist">
            {TABS.map((t) => (
              <button key={t} type="button" role="tab" aria-selected={tab === t} className={`tab${tab === t ? " is-active" : ""}`} onClick={() => setTab(t)}>{t}</button>
            ))}
          </div>

          {tab === "Layout" && (
            <Group title="Position & size">
              <Row label="Horizontal"><Seg value={draft.position.x} options={[["left", "Left"], ["center", "Centre"], ["right", "Right"]]} onChange={(v) => update("position.x", v)} /></Row>
              <Row label="Vertical"><Seg value={draft.position.y} options={[["top", "Top"], ["middle", "Middle"], ["bottom", "Bottom"]]} onChange={(v) => update("position.y", v)} /></Row>
              <Row label="Card layout"><Seg value={draft.orientation} options={[["stack", "Stacked"], ["split", "Split (picture left)"]]} onChange={(v) => update("orientation", v)} /></Row>
              <Slider label="Width" value={draft.width} min={420} max={1100} step={10} unit="px" onChange={(v) => update("width", v)} />
              <Slider label="Corner radius" value={draft.radius} min={0} max={40} unit="px" onChange={(v) => update("radius", v)} />
              <Slider label="Padding" value={draft.padding} min={8} max={48} unit="px" onChange={(v) => update("padding", v)} />
              <Slider label="Space between rows" value={draft.gap} min={4} max={24} unit="px" onChange={(v) => update("gap", v)} />
            </Group>
          )}

          {tab === "Background" && (
            <Group title="Card background">
              <Slider label="Opacity" value={draft.bg.opacity} min={0} max={100} unit="%" onChange={(v) => update("bg.opacity", v)} />
              <Row label="Colour"><input type="color" value={draft.bg.color} onChange={(e) => update("bg.color", e.target.value)} /></Row>
              <Slider label="Blur behind card" value={draft.bg.blur} min={0} max={20} unit="px" onChange={(v) => update("bg.blur", v)} />
              <Row label="Border colour"><input type="color" value={draft.border.color} onChange={(e) => update("border.color", e.target.value)} /></Row>
              <Slider label="Border opacity" value={draft.border.opacity} min={0} max={100} unit="%" onChange={(v) => update("border.opacity", v)} />
              <Row label="Drop shadow"><input type="checkbox" checked={draft.shadow} onChange={(e) => update("shadow", e.target.checked)} /></Row>
            </Group>
          )}

          {tab === "Text" && (
            <Group title="Text & colours">
              <Row label="Text"><input type="color" value={draft.text.color} onChange={(e) => update("text.color", e.target.value)} /></Row>
              <Row label="Topic line"><input type="color" value={draft.text.accent} onChange={(e) => update("text.accent", e.target.value)} /></Row>
              <Row label="Hints"><input type="color" value={draft.text.hint} onChange={(e) => update("text.hint", e.target.value)} /></Row>
              <Row label="Answer"><input type="color" value={draft.text.answer} onChange={(e) => update("text.answer", e.target.value)} /></Row>
              <Row label="Font"><select className="input select-sm" value={draft.text.font} onChange={(e) => update("text.font", e.target.value)}>
                <option>Inter</option><option>Georgia</option><option>Courier New</option><option>Impact</option>
              </select></Row>
              <Slider label="Title size" value={draft.text.title} min={20} max={64} unit="px" onChange={(v) => update("text.title", v)} />
              <Slider label="Body size" value={draft.text.body} min={12} max={30} unit="px" onChange={(v) => update("text.body", v)} />
            </Group>
          )}

          {tab === "Hints" && (
            <Group title="Hints">
              <Row label="Layout"><Seg value={draft.hints.layout} options={[["stack", "Stack"], ["row", "Row"], ["hidden", "Hide"]]} onChange={(v) => update("hints.layout", v)} /></Row>
              <Row label="Scratch-card reveal"><input type="checkbox" checked={draft.hints.scratch} onChange={(e) => update("hints.scratch", e.target.checked)} /></Row>
              <Row label="Show unlock times"><input type="checkbox" checked={draft.hints.locked} onChange={(e) => update("hints.locked", e.target.checked)} /></Row>
            </Group>
          )}

          {tab === "Timer & answer" && (
            <Group title="Timer & answer">
              <Row label="Timer style"><Seg value={draft.timer.style} options={[["ring", "Ring"], ["number", "Number"], ["bar", "Bar"]]} onChange={(v) => update("timer.style", v)} /></Row>
              <Row label="Timer colour"><input type="color" value={draft.timer.color} onChange={(e) => update("timer.color", e.target.value)} /></Row>
              <Row label="Show answer picture"><input type="checkbox" checked={draft.art.show} onChange={(e) => update("art.show", e.target.checked)} /></Row>
              <Slider label="Picture size" value={draft.art.size} min={60} max={220} unit="px" onChange={(v) => update("art.size", v)} />
            </Group>
          )}

          {tab === "Custom HTML & CSS" && (
            <Group title="Custom template">
              <p className="muted small">Replaces the built-in card. It runs in a sandboxed frame: it cannot reach your account or the site, and scripts are removed.</p>
              <Row label="Use custom template"><input type="checkbox" checked={draft.custom.on} onChange={(e) => update("custom.on", e.target.checked)} /></Row>
              <label className="field"><span>HTML</span>
                <textarea className="input code" rows={10} spellCheck={false} value={draft.custom.html} onChange={(e) => update("custom.html", e.target.value)} />
              </label>
              <label className="field"><span>CSS</span>
                <textarea className="input code" rows={8} spellCheck={false} value={draft.custom.css} onChange={(e) => update("custom.css", e.target.value)} />
              </label>
              <p className="muted small">Placeholders like <code>{"{{prompt}}"}</code> are filled from the live quiz. Use them in text. Attribute placeholders update when the question changes; the timer only works in text.</p>
            </Group>
          )}
        </aside>

        <section className="design-preview-wrap">
          <div className="design-preview-head">
            <span className="muted small">Preview · sample quiz</span>
            <button className="btn btn-sm" type="button" onClick={() => setRevealed((v) => !v)}>{revealed ? "Hide answer" : "Show answer"}</button>
          </div>
          <div className="design-preview">
            <div className="design-preview-stream" />
            <div className="design-preview-stage">
              <OverlayScene design={draft} values={revealed ? SAMPLE_REVEALED : SAMPLE} />
            </div>
          </div>
          <details className="design-json">
            <summary className="muted small">Design JSON</summary>
            <pre>{JSON.stringify(draft, null, 2)}</pre>
          </details>
        </section>

        <aside className="design-placeholders panel">
          <h3>Placeholders</h3>
          <p className="muted small">Use these in the custom HTML. They are replaced with the current question.</p>
          <table className="table">
            <tbody>
              {PLACEHOLDERS.map((p) => (
                <tr key={p.name}>
                  <td><code>{`{{${p.name}}}`}</code></td>
                  <td className="small">{p.help}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </aside>
      </div>
    </main>
  );
}

// ---------- Small controls ----------
function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="panel design-group">
      <h3>{title}</h3>
      {children}
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="design-row">
      <span>{label}</span>
      {children}
    </div>
  );
}

function Seg<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <span className="seg">
      {options.map(([v, label]) => (
        <button key={v} type="button" className={v === value ? "is-on" : ""} onClick={() => onChange(v)}>{label}</button>
      ))}
    </span>
  );
}

function Slider({ label, value, min, max, step = 1, unit, onChange }: { label: string; value: number; min: number; max: number; step?: number; unit: string; onChange: (v: number) => void }) {
  return (
    <div className="design-slider">
      <div className="design-row">
        <span>{label}</span>
        <span className="muted small">{value}{unit}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

