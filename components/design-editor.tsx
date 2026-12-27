"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { CHAT_CTA, DEFAULT_DESIGN, OVERLAY_FONTS, PLACEHOLDERS, PRESETS, applyPresetTo, mergeDesign, type OverlayDesign, type OverlayValues } from "@/lib/design";
import { fetchDesign, isCloud, saveDesign } from "@/lib/store";
import { OverlayScene } from "./overlay-scene";
import { RevealPanel } from "./reveal-panel";
import { useAuth, useToast } from "./providers";
import { Popup, useConfirm } from "./popup";
import { EmptyState } from "./empty-state";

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
  timer: 29, timer_pct: 29, winner: "Viewer got it", answer: "", answer_label: "Answer", answer_image: "", seconds: 100, cta: CHAT_CTA,
};
const SAMPLE_REVEALED: OverlayValues = { ...SAMPLE, answer: "Dead Hard", cta: "" };
const SAMPLE_ANSWERS = [
  { id: "1", name: "pixelmoth", guess: "dead hard" },
  { id: "2", name: "gravelpit", guess: "sprint burst" },
  { id: "3", name: "tomas_r", guess: "lithe" },
];

const SECTIONS = ["Layout", "Background", "Text", "Hints", "Timer & answer", "Custom template"] as const;
type Section = (typeof SECTIONS)[number];

const LOGICAL_W = 1920;
const LOGICAL_H = 1080;
const ZOOM_MIN = 50;
const ZOOM_MAX = 200;
const ZOOM_STEP = 10;

export function DesignEditor() {
  const { user, ready, openAuth } = useAuth();
  const toast = useToast();
  const [draft, setDraft] = useState<OverlayDesign>(DEFAULT_DESIGN);
  const [surfaceEl, setSurfaceEl] = useState<HTMLDivElement | null>(null);
  const [surfaceW, setSurfaceW] = useState(0);
  const [zoom, setZoom] = useState(100);
  const [saved, setSaved] = useState<OverlayDesign>(DEFAULT_DESIGN);
  const [open, setOpen] = useState<Section | null>("Layout");
  const [revealed, setRevealed] = useState(false);
  const [showPlaceholders, setShowPlaceholders] = useState(false);
  const { ask, dialog: confirmDialog } = useConfirm();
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

  // Track the canvas width so the preview always fits it.
  useEffect(() => {
    if (!surfaceEl) return;
    const ro = new ResizeObserver(() => setSurfaceW(surfaceEl.clientWidth));
    ro.observe(surfaceEl);
    setSurfaceW(surfaceEl.clientWidth);
    return () => ro.disconnect();
  }, [surfaceEl]);

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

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
    setDraft((d) => applyPresetTo(d, p));
  }

  async function reset() {
    if (await ask("Reset the overlay to the default design? Nothing changes on your stream until you press Save.")) setDraft(DEFAULT_DESIGN);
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

  async function copyJson() {
    try {
      await navigator.clipboard.writeText(JSON.stringify(draft, null, 2));
      toast("Design JSON copied", "success");
    } catch {
      toast("Could not copy the design JSON in this browser.", "warn");
    }
  }

  if (!isCloud) {
    return <main className="container"><EmptyState icon="🎨" title="The overlay designer is not set up here" body="The overlay designer needs Supabase configured." /></main>;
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

  const toggle = (s: Section) => setOpen((cur) => (cur === s ? null : s));
  // Preview scale: the 1920x1080 stage fits the canvas width at 100%, then zoom multiplies it.
  const innerW = Math.max(200, (surfaceW || LOGICAL_W) - 58);
  const scale = (innerW / LOGICAL_W) * (zoom / 100);

  return (
    <main className="design-page">
      <header className="design-top">
        <div className="design-top-title">
          <h1>Overlay editor</h1>
          <span className={`design-state${dirty ? " is-dirty" : ""}`}>{dirty ? "Unsaved changes" : "All changes saved"}</span>
        </div>
        <div className="design-actions">
          <button className="btn btn-sm" type="button" onClick={() => reset()} data-tip="Put the default design back in the editor. Not saved until you press Save.">Reset</button>
          <button className="btn btn-sm" type="button" onClick={() => setShowImport(true)} data-tip="Paste design code from an AI or another copy and load it into the editor.">Import JSON</button>
          <button className="btn btn-sm" type="button" onClick={copyJson} data-tip="Copy your design as code. Give it to an AI to improve the overlay, then Import JSON the result.">Copy JSON</button>
          <button className="btn btn-primary btn-sm" type="button" onClick={save} disabled={busy || !dirty} data-tip="Publish this design to your OBS overlay. It updates within a second.">
            {busy ? "Saving…" : "Save"}
          </button>
        </div>
      </header>

      <Popup
        open={showImport}
        onClose={() => setShowImport(false)}
        title="Import design JSON"
        subtitle="Load a design from an AI or another copy of your overlay"
        wide
        footer={
          <>
            <button className="btn btn-sm" type="button" onClick={() => setShowImport(false)}>Cancel</button>
            <button className="btn btn-primary btn-sm" type="button" onClick={importJson} disabled={!importText.trim()}>Load into editor</button>
          </>
        }
      >
        <div className="import-help">
          <p><strong>Want a better-looking overlay?</strong> Copy the code with <em>Copy JSON</em>, paste it into your AI (ChatGPT, Claude or similar) and ask, for example: “Make this overlay bolder and easier to read on a 1080p stream.”</p>
          <p className="muted small">Paste the JSON it sends back below and press Load into editor. Nothing goes live until you press Save.</p>
        </div>
        <textarea
          className="input import-code"
          rows={12}
          spellCheck={false}
          value={importText}
          onChange={(e) => setImportText(e.target.value)}
          placeholder='Paste design JSON here, e.g. { "width": 760, "radius": 22, ... }'
          aria-label="Design JSON"
        />
      </Popup>

      <div className="design-grid">
        <aside className="design-sidebar" aria-label="Overlay settings">
          <Section title="Layout" open={open === "Layout"} onToggle={() => toggle("Layout")}>
            <Row label="Horizontal"><Seg value={draft.position.x} options={[["left", "Left"], ["center", "Centre"], ["right", "Right"]]} onChange={(v) => update("position.x", v)} /></Row>
            <Row label="Vertical"><Seg value={draft.position.y} options={[["top", "Top"], ["middle", "Middle"], ["bottom", "Bottom"]]} onChange={(v) => update("position.y", v)} /></Row>
            <Row label="Answer picture"><Seg value={draft.orientation} options={[["stack", "Above"], ["split", "Beside"]]} onChange={(v) => update("orientation", v)} /></Row>
            <Slider label="Width" value={draft.width} min={420} max={1100} step={10} unit="px" onChange={(v) => update("width", v)} />
            <Slider label="Corner radius" value={draft.radius} min={0} max={40} unit="px" onChange={(v) => update("radius", v)} />
            <Slider label="Padding" value={draft.padding} min={8} max={48} unit="px" onChange={(v) => update("padding", v)} />
            <Slider label="Space between rows" value={draft.gap} min={4} max={24} unit="px" onChange={(v) => update("gap", v)} />
          </Section>

          <Section title="Background" open={open === "Background"} onToggle={() => toggle("Background")}>
            <Row label="Preset">
              <select className="input select-sm" defaultValue="" onChange={(e) => { applyPreset(e.target.value); e.target.value = ""; }}>
                <option value="">Choose…</option>
                {Object.entries(PRESETS).map(([k, p]) => <option key={k} value={k}>{p.label}</option>)}
              </select>
            </Row>
            <Slider label="Opacity" value={draft.bg.opacity} min={0} max={100} unit="%" onChange={(v) => update("bg.opacity", v)} />
            <Row label="Colour"><input type="color" value={draft.bg.color} onChange={(e) => update("bg.color", e.target.value)} /></Row>
            <Slider label="Blur behind card" value={draft.bg.blur} min={0} max={20} unit="px" onChange={(v) => update("bg.blur", v)} />
            <Row label="Border colour"><input type="color" value={draft.border.color} onChange={(e) => update("border.color", e.target.value)} /></Row>
            <Slider label="Border opacity" value={draft.border.opacity} min={0} max={100} unit="%" onChange={(v) => update("border.opacity", v)} />
            <Row label="Drop shadow"><input type="checkbox" checked={draft.shadow} onChange={(e) => update("shadow", e.target.checked)} /></Row>
          </Section>

          <Section title="Text" open={open === "Text"} onToggle={() => toggle("Text")}>
            <Row label="Text"><input type="color" value={draft.text.color} onChange={(e) => update("text.color", e.target.value)} /></Row>
            <Row label="Header plate"><input type="color" value={draft.text.accent} onChange={(e) => update("text.accent", e.target.value)} /></Row>
            <Row label="Hints"><input type="color" value={draft.text.hint} onChange={(e) => update("text.hint", e.target.value)} /></Row>
            <Row label="Answer"><input type="color" value={draft.text.answer} onChange={(e) => update("text.answer", e.target.value)} /></Row>
            <Row label="Font">
              <select className="input select-sm" value={draft.text.font} onChange={(e) => update("text.font", e.target.value)}>
                {Object.keys(OVERLAY_FONTS).map((f) => <option key={f}>{f}</option>)}
              </select>
            </Row>
            <Slider label="Title size" value={draft.text.title} min={20} max={64} unit="px" onChange={(v) => update("text.title", v)} />
            <Slider label="Body size" value={draft.text.body} min={12} max={30} unit="px" onChange={(v) => update("text.body", v)} />
          </Section>

          <Section title="Hints" open={open === "Hints"} onToggle={() => toggle("Hints")}>
            <Row label="Layout"><Seg value={draft.hints.layout} options={[["stack", "Stack"], ["row", "Row"], ["hidden", "Hide"]]} onChange={(v) => update("hints.layout", v)} /></Row>
            <Row label="Scratch-card reveal"><input type="checkbox" checked={draft.hints.scratch} onChange={(e) => update("hints.scratch", e.target.checked)} /></Row>
            <Row label="Show unlock times"><input type="checkbox" checked={draft.hints.locked} onChange={(e) => update("hints.locked", e.target.checked)} /></Row>
          </Section>

          <Section title="Timer & answer" open={open === "Timer & answer"} onToggle={() => toggle("Timer & answer")}>
            <Row label="Timer style"><Seg value={draft.timer.style} options={[["lamps", "Lamps"], ["ring", "Ring"], ["number", "Number"], ["bar", "Bar"]]} onChange={(v) => update("timer.style", v)} /></Row>
            <Row label="Timer colour"><input type="color" value={draft.timer.color} onChange={(e) => update("timer.color", e.target.value)} /></Row>
            <Row label="Show answer picture"><input type="checkbox" checked={draft.art.show} onChange={(e) => update("art.show", e.target.checked)} /></Row>
            <Slider label="Picture size" value={draft.art.size} min={60} max={220} unit="px" onChange={(v) => update("art.size", v)} />
          </Section>

          <Section title="Custom template" open={open === "Custom template"} onToggle={() => toggle("Custom template")}>
            <p className="muted small">Replaces the built-in card. It runs in a sandboxed frame: it cannot reach your account or the site, and scripts are removed.</p>
            <Row label="Use custom template"><input type="checkbox" checked={draft.custom.on} onChange={(e) => update("custom.on", e.target.checked)} /></Row>
            <label className="field"><span>HTML</span>
              <textarea className="input code" rows={10} spellCheck={false} value={draft.custom.html} onChange={(e) => update("custom.html", e.target.value)} />
            </label>
            <label className="field"><span>CSS</span>
              <textarea className="input code" rows={8} spellCheck={false} value={draft.custom.css} onChange={(e) => update("custom.css", e.target.value)} />
            </label>
            <p className="muted small">Use placeholders such as <code>{"{{prompt}}"}</code> in the HTML. Open the placeholder list under the preview to see them all.</p>
          </Section>
        </aside>

        <section className="design-canvas">
          <div className="design-canvas-surface" ref={setSurfaceEl}>
            <div className="design-preview" style={{ width: LOGICAL_W * scale, height: LOGICAL_H * scale }}>
              <div className="design-preview-stream" />
              <div className="design-preview-stage" style={{ width: LOGICAL_W, height: LOGICAL_H, transform: `scale(${scale})` }}>
                {revealed && !(draft.custom.on && draft.custom.html.trim()) ? (
                  <RevealPanel design={draft} answer="Dead Hard" image="/icons/icon-512.png" guesses={SAMPLE_ANSWERS} />
                ) : (
                  <OverlayScene design={draft} values={revealed ? SAMPLE_REVEALED : SAMPLE} />
                )}
              </div>
            </div>
          </div>
          <div className="design-canvas-bar">
            <span className="muted small">Preview · sample quiz</span>
            <div className="design-canvas-tools">
              <div className="design-zoom" role="group" aria-label="Preview zoom">
                <button className="btn btn-sm" type="button" aria-label="Zoom out" data-tip="Zoom out" onClick={() => setZoom((z) => Math.max(ZOOM_MIN, z - ZOOM_STEP))} disabled={zoom <= ZOOM_MIN}>−</button>
                <button className="btn btn-sm design-zoom-level" type="button" onClick={() => setZoom(100)} data-tip="Click to fit the whole overlay in the window">{zoom}%</button>
                <button className="btn btn-sm" type="button" aria-label="Zoom in" data-tip="Zoom in" onClick={() => setZoom((z) => Math.min(ZOOM_MAX, z + ZOOM_STEP))} disabled={zoom >= ZOOM_MAX}>+</button>
              </div>
              <button className="btn btn-sm" type="button" aria-pressed={revealed} onClick={() => setRevealed((v) => !v)} data-tip="Preview the answer reveal, as viewers see it after a question ends">
                {revealed ? "Hide answer" : "Show answer"}
              </button>
              <button className="btn btn-sm" type="button" onClick={() => setShowPlaceholders(true)} data-tip="List the {{placeholders}} you can use in a custom HTML template">
                Placeholders
              </button>
            </div>
          </div>
        </section>
      </div>

      <Popup open={showPlaceholders} onClose={() => setShowPlaceholders(false)} title="Placeholders" subtitle="Use these in your custom HTML. They are replaced with the current question.">
        <table className="table design-placeholders">
          <tbody>
            {PLACEHOLDERS.map((p) => (
              <tr key={p.name}>
                <td><code>{`{{${p.name}}}`}</code></td>
                <td className="small">{p.help}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Popup>
      {confirmDialog}
    </main>
  );
}

// ---------- Small controls ----------
function Section({ title, open, onToggle, children }: { title: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <div className="design-section">
      <button type="button" className="design-section-head" aria-expanded={open} onClick={onToggle}>
        <span>{title}</span>
        <span className="design-chev" aria-hidden="true">{open ? "−" : "+"}</span>
      </button>
      {open && <div className="design-section-body">{children}</div>}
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
        <button key={v} type="button" className={v === value ? "is-on" : ""} aria-pressed={v === value} onClick={() => onChange(v)}>{label}</button>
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
