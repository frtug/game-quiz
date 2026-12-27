"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { buildCustomDocument, designVars, hintLockLabel, staticSignature, type OverlayDesign, type OverlayValues } from "@/lib/design";
import { COINS_CORRECT, COINS_WRONG, signedCoins } from "@/lib/scoring";
import { Lamps } from "./lamps";

// A burst of confetti around the winners' names.
export function WinnerName({ children }: { children: ReactNode }) {
  return (
    <span className="winner-name">
      <span className="party" aria-hidden="true">🎉</span>
      <span className="winner-list">{children}</span>
      <span className="confetti" aria-hidden="true">
        {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
          <i key={deg} style={{ "--a": `${deg}deg` } as CSSProperties} />
        ))}
      </span>
    </span>
  );
}

// Draws the question card for the given values and design. Pure: the overlay page, the designer preview
// and the home page demo all use it.
export function OverlayScene({ design, values, leaving = false }: { design: OverlayDesign; values: OverlayValues; leaving?: boolean }) {
  const stageStyle = {
    ...designVars(design),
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

  const seconds = Number(values.seconds) || 0;
  const running = values.timer !== "";
  const share = (Number(values.timer_pct) || 0) / 100;
  const low = running && Number(values.timer) <= 10;
  const timer = design.timer.style;

  return (
    <div className="overlay-stage" style={stageStyle}>
      <div className={`overlay-card${leaving ? " is-leaving" : ""}`}>
        <header className="overlay-top">
          <span className="overlay-mode">{String(values.mode)}</span>
          {values.kind && <span className="overlay-kind">{String(values.kind)}</span>}
          <span className="overlay-count">{String(values.index)} / {String(values.total)}</span>
          {running && (
            <span
              className={`overlay-timer${timer === "ring" ? " is-ring" : ""}${low ? " is-low" : ""}`}
              style={{ "--p": share.toFixed(4) } as CSSProperties}
            >
              <b>{String(values.timer)}</b>
            </span>
          )}
        </header>
        {running && timer === "lamps" && <Lamps share={share} low={low} />}
        {running && timer === "bar" && (
          <span className={`overlay-bar${low ? " is-low" : ""}`}><i style={{ width: `${share * 100}%` }} /></span>
        )}

        <div className="overlay-main">
          <div className="overlay-body">
            <p className="overlay-title">{String(values.prompt)}</p>
            {values.image && values.prompt && (
              // eslint-disable-next-line @next/next/no-img-element -- user-supplied URLs
              <img className="overlay-img" src={String(values.image)} alt="" />
            )}
            {values.description && values.description !== values.prompt && <p className="overlay-desc">{String(values.description)}</p>}

            {design.hints.layout !== "hidden" && (
              <ol className={`overlay-hints${design.hints.layout === "row" ? " is-row" : ""}`}>
                {[1, 2, 3].map((i) => {
                  const shown = values[`hint${i}_status`] === "shown";
                  const text = shown ? String(values[`hint${i}`]) : design.hints.locked && seconds ? hintLockLabel(i - 1, seconds) : "";
                  return (
                    <li key={i} className={`overlay-hint ${shown ? "is-shown" : "is-locked"}`}>
                      {shown && design.hints.scratch && <i className="scratch-layer" aria-hidden="true" />}
                      <span>Hint {i}</span>
                      {text}
                    </li>
                  );
                })}
              </ol>
            )}

          </div>
        </div>

        {values.cta && (
          <p className="overlay-cta">
            <span><ChatCta text={String(values.cta)} /></span>
            {values.chat !== "off" && <span className="overlay-prize">Right {signedCoins(COINS_CORRECT)} · Wrong {signedCoins(COINS_WRONG)} Auric coins</span>}
          </p>
        )}
      </div>
    </div>
  );
}

// Shows the chat command as a key-like chip so viewers can see exactly what to type.
export function ChatCta({ text }: { text: string }) {
  return text.split(/(!quiz <answer>)/).map((part, i) => (part.startsWith("!quiz") ? <kbd key={i}>{part}</kbd> : part));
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
