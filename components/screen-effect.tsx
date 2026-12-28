import type { CSSProperties } from "react";
import type { ScreenEffect as Effect } from "@/lib/effects";
import { BlurSpot } from "./blur-spot";
import { NukeEffect } from "./nuke-effect";

const MOVING = ["rain", "rise", "run"];
const list = (n: number) => Array.from({ length: n }, (_, i) => i);
// Looks random but is the same every time: a value between 0 and 1 for the i-th piece.
const mixed = (i: number, salt: number) => {
  const v = Math.sin((i + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  return v - Math.floor(v);
};
// Evenly spread over the width, in jumps, so neighbours in the list are far apart.
const across = (i: number) => ((i + 1) * 0.618034) % 1;

// What the screen shows when a viewer redeems something: the item's name and emoji pop up all over it, 12 to 15 times.
// Items from lib/effects.ts add falling emojis, or one big word with light beams. It is drawn under the question card, so a
// question stays readable. place: where the big word goes, so the question card does not cover it.
export function ScreenEffect({ name, emoji, effect, place }: { name: string; emoji: string; effect?: Effect; place: "middle" | "top" | "bottom" }) {
  if (effect?.style === "spot") return <BlurSpot />;
  if (effect?.style === "nuke") return <NukeEffect />;
  const hero = effect?.style === "hero";
  // Short names go five across. Longer ones need wider places to stay readable.
  const long = name.length > 8;
  const cols = long ? 3 : 5;
  const rows = long ? 4 : 3;
  // One name in each cell of a grid, a little off centre. A big word keeps the middle of its row free, or the whole row when it is a long one.
  const heroRow = { top: 0, middle: 1, bottom: 2 }[place];
  const wide = hero && effect.show[0].length > 3;
  const cells = list(cols * rows).filter((c) => !(hero && Math.floor(c / cols) === heroRow && (wide || (c % cols > 0 && c % cols < cols - 1))));
  return (
    <div className={`fx${effect ? ` fx-${effect.id}` : ""}`} style={{ "--c1": effect?.colors[0] ?? "#ffd34d", "--c2": effect?.colors[1] ?? "#ffffff" } as CSSProperties} aria-hidden="true">
      {hero && (
        <div className={`fx-hero is-${place}`}>
          <span className="fx-frame" />
          <div className="fx-center">
            <span className="fx-beams" />
            <span className="fx-word" style={{ "--size": `min(300px, ${(86 / effect.show[0].length).toFixed(1)}vw)` } as CSSProperties}>{effect.show[0]}</span>
          </div>
        </div>
      )}
      {effect && MOVING.includes(effect.style) && (
        <div className={`fx-${effect.style}`}>
          {list(26).map((i) => (
            <i key={i} style={{ "--x": `${3 + across(i) * 90}%`, "--y": `${6 + across(i) * 80}%`, "--r": `${Math.round(mixed(i, 2) * 50 - 25)}deg`, "--s": (0.7 + mixed(i, 3) * 0.9).toFixed(2), "--d": `${(mixed(i, 4) * 1.8).toFixed(2)}s` } as CSSProperties}>
              {effect.show[i % effect.show.length]}
            </i>
          ))}
        </div>
      )}
      <div className="fx-names">
        {cells.map((c, i) => (
          <i
            key={c}
            style={
              {
                "--x": `${5 + ((c % cols) + 0.5 + (mixed(c, 5) - 0.5) * 0.14) * (90 / cols)}%`,
                "--y": `${9 + (Math.floor(c / cols) + 0.5 + (mixed(c, 6) - 0.5) * 0.5) * (88 / rows)}%`,
                "--r": `${Math.round(mixed(c, 7) * 28 - 14)}deg`,
                "--s": ((0.75 + mixed(c, 8) * 0.3) * Math.min(1, (long ? 11 : 6) / Math.max(1, name.length))).toFixed(2),
                "--d": `${(mixed(c, 9) * 1.1).toFixed(2)}s`,
              } as CSSProperties
            }
          >
            <b><span>{emoji}</span> {effect?.style === "storm" ? effect.show[i % effect.show.length] : name}</b>
          </i>
        ))}
      </div>
    </div>
  );
}
