import type { CSSProperties } from "react";
import type { ScreenEffect as Effect } from "@/lib/effects";

const list = (n: number) => Array.from({ length: n }, (_, i) => i);
// Looks random but is the same every time: a value between 0 and 1 for the i-th piece.
const mixed = (i: number, salt: number) => {
  const v = Math.sin((i + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  return v - Math.floor(v);
};
// Evenly spread over the width, in jumps, so neighbours in the list are far apart.
const across = (i: number) => ((i + 1) * 0.618034) % 1;

// A full-screen effect a viewer bought. It is drawn behind the quiz, so a question stays readable.
// place: where the big word goes, so the question card does not cover it.
export function ScreenEffect({ effect, place }: { effect: Effect; place: "middle" | "top" | "bottom" }) {
  const colors = { "--c1": effect.colors[0], "--c2": effect.colors[1] } as CSSProperties;
  if (effect.style === "hero") {
    return (
      <div className={`fx fx-hero is-${place} fx-${effect.id}`} style={colors} aria-hidden="true">
        <span className="fx-frame" />
        <div className="fx-center">
          <span className="fx-beams" />
          <span className="fx-word">{effect.show[0]}</span>
        </div>
      </div>
    );
  }
  const storm = effect.style === "storm";
  return (
    <div className={`fx ${storm ? "fx-storm" : "fx-rain"}`} style={colors} aria-hidden="true">
      {list(storm ? 34 : 46).map((i) => (
        <i
          key={i}
          style={
            {
              "--x": `${3 + across(i) * 88}%`,
              "--y": `${4 + mixed(i, 1) * 84}%`,
              "--r": `${Math.round(mixed(i, 2) * 50 - 25)}deg`,
              "--s": (0.7 + mixed(i, 3) * (storm ? 1.3 : 0.9)).toFixed(2),
              "--d": `${(storm ? i * 0.13 : mixed(i, 4) * 4.2).toFixed(2)}s`,
            } as CSSProperties
          }
        >
          {effect.show[i % effect.show.length]}
        </i>
      ))}
    </div>
  );
}
