import type { CSSProperties } from "react";
import { QUESTION_KINDS, hintUnlockAt } from "./config";
import type { OverlayState } from "./types";

// How viewers take part. Shown on the overlays whenever chat answers are being read.
export const CHAT_CTA = "To play, type !quiz <answer> in chat";

// ---------- Overlay design (one per streamer) ----------
export type OverlayDesign = {
  position: { x: "left" | "center" | "right"; y: "top" | "middle" | "bottom" };
  orientation: "stack" | "split"; // split puts the answer picture in a left column
  width: number;
  radius: number;
  padding: number;
  gap: number;
  bg: { color: string; opacity: number; blur: number }; // opacity 0-100
  border: { color: string; opacity: number }; // 0-100
  shadow: boolean;
  text: { color: string; accent: string; hint: string; answer: string; font: string; title: number; body: number };
  hints: { layout: "stack" | "row" | "hidden"; scratch: boolean; locked: boolean };
  timer: { style: "lamps" | "ring" | "number" | "bar"; color: string };
  art: { show: boolean; size: number };
  custom: { on: boolean; html: string; css: string };
};

export const DEFAULT_HTML = `<div class="my-card">
  <div class="top"><span class="eyebrow">{{eyebrow}}</span><span class="timer">{{timer}}</span></div>
  <p class="title">{{prompt}}</p>
  <p class="desc">{{description}}</p>
  <ul class="hints">
    <li class="{{hint1_status}}">{{hint1}}</li>
    <li class="{{hint2_status}}">{{hint2}}</li>
    <li class="{{hint3_status}}">{{hint3}}</li>
  </ul>
  <p class="cta">{{cta}}</p>
  <div class="answer"><span>{{answer_label}}</span><strong>{{answer}}</strong></div>
</div>`;

export const DEFAULT_CSS = `.my-card { background: rgba(8,10,24,.7); border-radius: 18px; padding: 20px; color: #fff; }
.my-card .title { font-size: 34px; }
.my-card .hints li.shown { border-color: #fde047; }
.my-card .hints li.locked { opacity: .5; }`;

export const DEFAULT_DESIGN: OverlayDesign = {
  position: { x: "left", y: "bottom" },
  orientation: "stack",
  width: 840,
  radius: 14,
  padding: 26,
  gap: 16,
  bg: { color: "#17122b", opacity: 95, blur: 0 },
  border: { color: "#ff6b35", opacity: 100 },
  shadow: true,
  text: { color: "#f8f3ea", accent: "#ff6b35", hint: "#ffc24b", answer: "#4fe08a", font: "Anybody", title: 40, body: 22 },
  hints: { layout: "row", scratch: true, locked: true },
  timer: { style: "lamps", color: "#ffc24b" },
  art: { show: true, size: 132 },
  custom: { on: false, html: DEFAULT_HTML, css: DEFAULT_CSS },
};

// Starting points for the designer. Each changes colours and background only; layout, font and sizes stay.
type Preset = {
  label: string;
  patch: Pick<OverlayDesign, "bg" | "border" | "shadow"> & { text?: Partial<OverlayDesign["text"]>; timer?: Partial<OverlayDesign["timer"]> };
};
const { color, accent, hint, answer } = DEFAULT_DESIGN.text;
export const PRESETS: Record<string, Preset> = {
  buzzer: { label: "Buzzer (default)", patch: { bg: DEFAULT_DESIGN.bg, border: DEFAULT_DESIGN.border, shadow: true, text: { color, accent, hint, answer }, timer: { color: DEFAULT_DESIGN.timer.color } } },
  classic: { label: "Classic blue", patch: { bg: { color: "#080a18", opacity: 72, blur: 0 }, border: { color: "#ffffff", opacity: 35 }, shadow: true, text: { color: "#ffffff", accent: "#7dd3fc", hint: "#fde047", answer: "#4ade80" }, timer: { color: "#38bdf8" } } },
  glass: { label: "Clean glass", patch: { bg: { color: "#080a18", opacity: 22, blur: 0 }, border: { color: "#ffffff", opacity: 35 }, shadow: true } },
  solid: { label: "Solid dark", patch: { bg: { color: "#080a18", opacity: 92, blur: 0 }, border: { color: "#6d8dff", opacity: 60 }, shadow: true } },
  neon: { label: "Neon", patch: { bg: { color: "#1a0030", opacity: 70, blur: 6 }, border: { color: "#f472b6", opacity: 90 }, shadow: true, text: { color: "#ffffff", accent: "#22d3ee", hint: "#f0abfc", answer: "#a3e635" }, timer: { color: "#f472b6" } } },
  minimal: { label: "Minimal bar", patch: { bg: { color: "#000000", opacity: 50, blur: 0 }, border: { color: "#ffffff", opacity: 0 }, shadow: false } },
};

export function applyPresetTo(d: OverlayDesign, p: Preset): OverlayDesign {
  return { ...d, ...p.patch, text: { ...d.text, ...p.patch.text }, timer: { ...d.timer, ...p.patch.timer } };
}

// Fonts offered in the designer. Anybody is a headline face, so its small text is set in Onest.
const ANYBODY = '"Anybody Variable", Anybody, "Arial Black", sans-serif';
const ONEST = '"Onest Variable", Onest, system-ui, sans-serif';
const INTER = '"Inter Variable", Inter, system-ui, sans-serif';
export const OVERLAY_FONTS: Record<string, { display: string; body: string }> = {
  Anybody: { display: ANYBODY, body: ONEST },
  Onest: { display: ONEST, body: ONEST },
  Inter: { display: INTER, body: INTER },
  Georgia: { display: "Georgia, serif", body: "Georgia, serif" },
  "Courier New": { display: '"Courier New", monospace', body: '"Courier New", monospace' },
  Impact: { display: "Impact, sans-serif", body: "Impact, sans-serif" },
};
// Imported designs can name any font installed on the streamer's computer.
const fontsFor = (name: string) => OVERLAY_FONTS[name] ?? { display: `${name}, sans-serif`, body: `${name}, sans-serif` };

function rgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16) || 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const rgba = (hex: string, opacity: number) => `rgba(${rgb(hex).join(", ")}, ${opacity / 100})`;

// Dark or light text, whichever has more contrast on a solid plate of this colour.
function inkOn(hex: string) {
  const [r, g, b] = rgb(hex).map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.18 ? "#17100c" : "#ffffff";
}

// The design as CSS variables. Every overlay (question, reveal, top 3, chat answers) is styled from these.
export function designVars(d: OverlayDesign): CSSProperties {
  const font = fontsFor(d.text.font);
  return {
    "--ov-bg": rgba(d.bg.color, d.bg.opacity),
    "--ov-solid": d.bg.color,
    "--ov-blur": d.bg.blur ? `blur(${d.bg.blur}px)` : "none",
    "--ov-border": rgba(d.border.color, d.border.opacity),
    "--ov-shadow": d.shadow ? "0 14px 40px rgba(0, 0, 0, 0.45)" : "none",
    // See-through cards need a shadow behind the text to stay readable over gameplay.
    "--ov-text-shadow": d.bg.opacity < 80 ? "0 2px 6px rgba(0, 0, 0, 0.9)" : "none",
    "--ov-text": d.text.color,
    "--ov-accent": d.text.accent,
    "--ov-on-accent": inkOn(d.text.accent),
    "--ov-hint": d.text.hint,
    "--ov-answer": d.text.answer,
    "--ov-on-answer": inkOn(d.text.answer),
    "--ov-timer": d.timer.color,
    "--ov-display": font.display,
    "--ov-font": font.body,
    "--ov-title": `${d.text.title}px`,
    "--ov-body": `${d.text.body}px`,
    "--ov-width": `${d.width}px`,
    "--ov-radius": `${d.radius}px`,
    "--ov-pad": `${d.padding}px`,
    "--ov-gap": `${d.gap}px`,
  } as CSSProperties;
}

// Merge a saved (possibly partial or older) design over the defaults.
export function mergeDesign(saved: unknown): OverlayDesign {
  const s = (saved && typeof saved === "object" ? saved : {}) as Partial<OverlayDesign>;
  return {
    ...DEFAULT_DESIGN,
    ...s,
    position: { ...DEFAULT_DESIGN.position, ...s.position },
    bg: { ...DEFAULT_DESIGN.bg, ...s.bg },
    border: { ...DEFAULT_DESIGN.border, ...s.border },
    text: { ...DEFAULT_DESIGN.text, ...s.text },
    hints: { ...DEFAULT_DESIGN.hints, ...s.hints },
    timer: { ...DEFAULT_DESIGN.timer, ...s.timer },
    art: { ...DEFAULT_DESIGN.art, ...s.art },
    custom: { ...DEFAULT_DESIGN.custom, ...s.custom },
  };
}

// ---------- Placeholders for custom templates ----------
export const PLACEHOLDERS: { name: string; help: string }[] = [
  { name: "eyebrow", help: "Mode and position, e.g. Perks · 3 / 10" },
  { name: "index", help: "Question number (1-based)" },
  { name: "total", help: "Questions in this quiz" },
  { name: "mode", help: "Mode name, e.g. Perks" },
  { name: "kind", help: "Format label" },
  { name: "prompt", help: "The question text" },
  { name: "description", help: "Description text, if any" },
  { name: "image", help: "Question picture URL" },
  { name: "hint1", help: "Hint 1 text (empty until unlocked)" },
  { name: "hint2", help: "Hint 2 text" },
  { name: "hint3", help: "Hint 3 text" },
  { name: "hint1_status", help: '"shown" or "locked"' },
  { name: "hint2_status", help: '"shown" or "locked"' },
  { name: "hint3_status", help: '"shown" or "locked"' },
  { name: "timer", help: "Seconds left (text only, not inside attributes)" },
  { name: "timer_pct", help: "Seconds left as 0–100 (text only)" },
  { name: "cta", help: "How to play: To play, type !quiz <answer> in chat (empty when chat is not connected)" },
  { name: "winner", help: "Name of the first correct guess" },
  { name: "answer", help: "Answer, only after reveal" },
  { name: "answer_label", help: '"Answer" or "Time\'s up"' },
  { name: "answer_image", help: "Official picture of the answer (URL, attributes only)" },
];

export type OverlayValues = Record<string, string | number>;

// Values the overlay shows for the current quiz state. Winner and timer come from the page.
export function overlayValues(
  state: OverlayState,
  extra: { winner?: string; showAnswer: boolean; timeUp: boolean; secondsLeft: number; chatOn?: boolean }
): OverlayValues {
  const live = state.status === "running" || state.status === "revealed";
  const hintAt = (i: number) => (i < state.hints.length ? state.hints[i] : "");
  const hintStatus = (i: number) => (i < state.hints.length ? "shown" : "locked");
  const pct = state.seconds ? Math.max(0, Math.min(100, Math.round((extra.secondsLeft / state.seconds) * 100))) : 0;
  return {
    eyebrow: `${state.modeLabel} · ${state.index + 1} / ${state.total}`,
    index: state.index + 1,
    total: state.total,
    mode: state.modeLabel,
    kind: live && state.kind ? QUESTION_KINDS[state.kind].label : "",
    prompt: state.prompt,
    description: state.description,
    image: state.imageUrl,
    hint1: hintAt(0), hint2: hintAt(1), hint3: hintAt(2),
    hint1_status: hintStatus(0), hint2_status: hintStatus(1), hint3_status: hintStatus(2),
    timer: state.status === "running" ? Math.ceil(extra.secondsLeft) : "",
    timer_pct: state.status === "running" ? pct : "",
    winner: extra.winner ?? "",
    // "off" when the streamer has no chat connected: the overlay then shows no winner.
    chat: extra.chatOn === false ? "off" : "on",
    // Chat instruction shown while the question runs.
    cta: state.status === "running" && extra.chatOn !== false ? CHAT_CTA : "",
    answer: extra.showAnswer ? state.answer ?? "" : "",
    answer_label: extra.timeUp || state.timedOut ? "Time's up" : "Answer",
    answer_image: extra.showAnswer ? state.answerImage ?? "" : "",
    seconds: state.seconds,
  };
}

export const hintLockLabel = (i: number, seconds: number) => `Unlocks at ${Math.round(hintUnlockAt(i, seconds))}s`;

// ---------- Custom template: sanitise, fill placeholders, build the iframe document ----------
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
const BANNED_TAGS = ["script", "iframe", "object", "embed", "link", "meta", "base", "frame", "frameset", "applet", "form"];
const PH = /\{\{(\w+)\}\}/g;
const STATIC_KEYS = (name: string) => name !== "timer" && name !== "timer_pct";

// Turn the streamer's HTML/CSS into a safe fragment. Scripts and handlers are removed; the iframe
// is also sandboxed with no access to the site, so this is a second layer of protection.
export function buildCustomDocument(html: string, css: string, design: OverlayDesign, values: OverlayValues): string {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  const body = doc.body;

  let extraCss = "";
  body.querySelectorAll("style").forEach((el) => {
    extraCss += el.textContent ?? "";
    el.remove();
  });
  body.querySelectorAll(BANNED_TAGS.join(",")).forEach((el) => el.remove());

  const walker = doc.createTreeWalker(body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  const textNodes: Text[] = [];
  const elements: Element[] = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.nodeType === Node.TEXT_NODE) textNodes.push(n as Text);
    else elements.push(n as Element);
  }

  // Attributes: remove handlers and script URLs; fill placeholders with values (static only).
  for (const el of elements) {
    for (const attr of [...el.attributes]) {
      const name = attr.name.toLowerCase();
      const v = attr.value.trim().toLowerCase();
      if (name.startsWith("on") || ((name === "href" || name === "src" || name === "xlink:href") && (v.startsWith("javascript:") || v.startsWith("data:text")))) {
        el.removeAttribute(attr.name);
        continue;
      }
      el.setAttribute(attr.name, attr.value.replace(PH, (_, k: string) => (k in values && STATIC_KEYS(k) ? esc(String(values[k])) : "")));
    }
  }

  // Text: each placeholder becomes a span the page can update live when values change.
  for (const t of textNodes) {
    const raw = t.textContent ?? "";
    if (!PH.test(raw)) continue;
    PH.lastIndex = 0;
    const frag = doc.createDocumentFragment();
    let last = 0;
    for (const m of raw.matchAll(PH)) {
      const i = m.index ?? 0;
      if (i > last) frag.append(raw.slice(last, i));
      const key = m[1];
      if (key in values) {
        const span = doc.createElement("span");
        span.setAttribute("data-ph", key);
        span.textContent = String(values[key]);
        frag.append(span);
      }
      last = i + m[0].length;
    }
    if (last < raw.length) frag.append(raw.slice(last));
    t.replaceWith(frag);
  }

  const safeCss = `${css}\n${extraCss}`
    .replace(/@import[^;]*;?/gi, "")
    .replace(/url\(\s*(?!["']?https:|["']?data:image)[^)]*\)/gi, "none")
    .replace(/expression\s*\(/gi, "(")
    .replace(/<\/?style/gi, "");

  const align = { left: "flex-start", center: "center", right: "flex-end" }[design.position.x];
  const valign = { top: "flex-start", middle: "center", bottom: "flex-end" }[design.position.y];
  const bootstrapCss = `html,body{margin:0;background:transparent;width:100%;height:100%;overflow:hidden}
body{display:flex;justify-content:${align};align-items:${valign};padding:${design.padding}px;box-sizing:border-box;font-family:${fontsFor(design.text.font).body};color:${design.text.color}}
.ql-root{width:min(${design.width}px,100%);max-width:100%;box-sizing:border-box}`;

  const boot = `window.addEventListener('message',function(e){var d=e.data;if(!d||d.type!=='ql-values')return;var v=d.values||{};document.querySelectorAll('[data-ph]').forEach(function(n){var k=n.getAttribute('data-ph');if(k in v)n.textContent=String(v[k]);});});`;

  return `<!doctype html><html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src https: data:; font-src https: data:; script-src 'unsafe-inline'">
<style>${bootstrapCss}\n${safeCss}</style></head>
<body><div class="ql-root">${body.innerHTML}</div><script>${boot}</script></body></html>`;
}

// Values that change every tick (timer) are sent by message; everything else is part of the document.
export function staticSignature(html: string, css: string, design: OverlayDesign, values: OverlayValues) {
  const statics: OverlayValues = {};
  for (const [k, v] of Object.entries(values)) if (STATIC_KEYS(k)) statics[k] = v;
  return JSON.stringify([html, css, design.position, design.width, design.padding, design.text.font, design.text.color, statics]);
}
