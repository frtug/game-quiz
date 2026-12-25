"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { buildCustomDocument, hintLockLabel, staticSignature, type OverlayDesign, type OverlayValues } from "@/lib/design";

function hexToRgba(hex: string, a: number) {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const n = parseInt(full, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

// Draws the overlay for the given values and design. Pure: the overlay page and the designer preview both use it.
export function OverlayScene({ design, values, leaving = false }: { design: OverlayDesign; values: OverlayValues; leaving?: boolean }) {
  const stageStyle = {
    justifyContent: { left: "flex-start", center: "center", right: "flex-end" }[design.position.x],
    alignItems: { top: "flex-start", middle: "center", bottom: "flex-end" }[design.position.y],
  } as const;

  if (design.custom.on && design.custom.html.trim()) {
    return (
      <div className="overlay-stage" style={stageStyle}>
        <CustomOverlay design={design} values={values} />
      </div>
    );
  }

  const split = design.orientation === "split";
  const bg = hexToRgba(design.bg.color, design.bg.opacity / 100);
  const border = hexToRgba(design.border.color, design.border.opacity / 100);
  const seconds = Number(values.seconds) || 0;
  const running = values.timer !== "";
  const pct = Number(values.timer_pct) || 0;
  const timerText = String(values.timer);
  const showTimer = design.timer;

  return (
    <div className="overlay-stage" style={stageStyle}>
      <div
        className={`overlay-card${leaving ? " is-leaving" : ""}`}
        style={{
          width: `min(${design.width}px, 100%)`,
          padding: design.padding,
          borderRadius: design.radius,
          gap: design.gap,
          background: bg,
          border: `1px solid ${border}`,
          boxShadow: design.shadow ? "0 12px 30px rgba(0, 0, 0, 0.35)" : "none",
          backdropFilter: design.bg.blur ? `blur(${design.bg.blur}px)` : "none",
          color: design.text.color,
          fontFamily: design.text.font,
          fontSize: design.text.body,
          gridTemplateColumns: split ? "150px 1fr" : undefined,
        }}
      >
        {design.art.show && values.answer_image && (
          // eslint-disable-next-line @next/next/no-img-element -- official CDN URLs
          <img
            className="overlay-art"
            src={String(values.answer_image)}
            alt=""
            style={
              split
                ? { position: "static", width: Math.min(design.art.size, 150), height: Math.min(design.art.size, 150), gridRow: "span 3" }
                : { width: design.art.size, height: design.art.size, top: design.padding, right: design.padding }
            }
          />
        )}
        <div style={{ display: "grid", gap: design.gap, gridColumn: split ? "2" : undefined }}>
          <div className="overlay-top">
            <span className="overlay-eyebrow" style={{ color: design.text.accent }}>{String(values.eyebrow)}</span>
            {running && showTimer.style === "ring" && (
              <span className={`overlay-timer${Number(values.timer) <= 10 ? " is-low" : ""}`} style={{ ["--p" as string]: (pct / 100).toFixed(4), background: `conic-gradient(${design.timer.color} calc(${pct / 100} * 360deg), rgba(255,255,255,0.25) 0)` }}>
                {timerText}
              </span>
            )}
            {running && showTimer.style === "number" && (
              <span style={{ fontSize: 32, fontWeight: 800, color: design.timer.color }}>{timerText}</span>
            )}
            {running && showTimer.style === "bar" && (
              <div style={{ width: 200, height: 10, borderRadius: 99, background: "rgba(255,255,255,0.25)", overflow: "hidden" }}>
                <div style={{ height: "100%", width: `${pct}%`, background: design.timer.color }} />
              </div>
            )}
          </div>

          {values.kind && <p className="overlay-kind" style={{ color: design.text.accent }}>{String(values.kind)}</p>}
          <p className="overlay-title" style={{ fontSize: design.text.title }}>{String(values.prompt)}</p>
          {values.cta && <p className="overlay-cta" style={{ color: design.text.accent }}>{String(values.cta)}</p>}
          {values.image && values.prompt && (
            // eslint-disable-next-line @next/next/no-img-element -- user-supplied URLs
            <img className="overlay-img" src={String(values.image)} alt="" />
          )}
          {values.description && (
            <p className="overlay-desc" style={{ borderLeftColor: design.text.accent, fontSize: design.text.body + 2 }}>{String(values.description)}</p>
          )}

          {design.hints.layout !== "hidden" && (
            <ol className={`overlay-hints${design.hints.layout === "row" ? " overlay-hints-row" : ""}`}>
              {[1, 2, 3].map((i) => {
                const shown = values[`hint${i}_status`] === "shown";
                const text = shown ? String(values[`hint${i}`]) : design.hints.locked && seconds ? hintLockLabel(i - 1, seconds) : "";
                return (
                  <li
                    key={i}
                    className={`overlay-hint ${shown ? "is-shown" : "is-locked"}`}
                    style={{
                      background: shown ? hexToRgba(design.text.hint, 0.18) : "rgba(8, 10, 24, 0.6)",
                      borderColor: hexToRgba(design.text.hint, shown ? 0.9 : 0.4),
                      color: shown ? design.text.color : "rgba(255,255,255,0.8)",
                      fontSize: design.text.body - 2,
                    }}
                  >
                    {shown && design.hints.scratch && <i className="scratch-layer" aria-hidden="true" />}
                    <span style={{ color: design.text.hint }}>Hint {i}</span>
                    {text}
                  </li>
                );
              })}
            </ol>
          )}

          <div className="overlay-result">
            {/* Winner appears only after the reveal: party popper, the name, and a short confetti burst. */}
            <div className={`overlay-winner${values.answer && values.chat !== "off" ? " is-visible" : ""}${values.answer && !values.winner ? " is-none" : ""}`}>
              {values.answer && values.winner ? (
                <span className="winner-name">
                  <span className="party" aria-hidden="true">🎉</span>
                  {String(values.winner)}
                  <span className="confetti" aria-hidden="true">
                    {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
                      <i key={deg} style={{ "--a": `${deg}deg` } as CSSProperties} />
                    ))}
                  </span>
                </span>
              ) : values.answer && values.chat !== "off" ? (
                "No winner"
              ) : (
                "\u00a0"
              )}
            </div>
            <div
              className={`overlay-answer${values.answer ? " is-visible" : ""}`}
              style={{ borderColor: design.text.answer, background: hexToRgba(design.text.answer, 0.2) }}
            >
              <span style={{ color: design.text.answer }}>{String(values.answer_label)}</span>
              <strong>{values.answer ? String(values.answer) : "\u00a0"}</strong>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// The streamer's own HTML runs in a sandboxed iframe: no access to the site, its cookies or storage.
function CustomOverlay({ design, values }: { design: OverlayDesign; values: OverlayValues }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const sig = staticSignature(design.custom.html, design.custom.css, design, values);
  // The document is rebuilt only when something static changes; the timer is sent as a message instead.
  // It is built in the browser only (it needs DOMParser), so server rendering leaves the frame empty.
  const [doc, setDoc] = useState("");
  const latest = useRef({ design, values });
  latest.current = { design, values };
  useEffect(() => {
    const { design: d, values: v } = latest.current;
    setDoc(buildCustomDocument(d.custom.html, d.custom.css, d, v));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- rebuild on the signature only
  }, [sig]);
  const liveJson = JSON.stringify(values);

  useEffect(() => {
    ref.current?.contentWindow?.postMessage({ type: "ql-values", values }, "*");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- send only when the values change
  }, [liveJson]);

  return (
    <iframe
      ref={ref}
      className="overlay-custom"
      title="Custom overlay"
      sandbox="allow-scripts"
      srcDoc={doc}
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0, background: "transparent" }}
    />
  );
}
