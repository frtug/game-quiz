import { designVars, type OverlayDesign } from "@/lib/design";
import { COINS_CORRECT, matchDistance, signedCoins } from "@/lib/scoring";
import type { Badges } from "@/lib/coins";
import { WinnerName } from "./overlay-scene";
import { NO_BADGES, ViewerBadge } from "./viewer-badge";

export type ChatAnswer = { id: string; name: string; guess: string; viewer?: string };

const SHOWN = 3;
// When the answers that did not match fade out, and when the winner pops in (both after the list appears).
const FILTER_AT_MS = 2600;
const WINNER_AT_MS = 3200;

// The three chat answers to show, one per person. Correct answers come first: closest to the real answer,
// then whoever sent theirs first. Any places left go to the latest other answers. Everyone with a correct answer is a winner.
export function topAnswers<T extends ChatAnswer>(guesses: T[], answer: string | null, person = false) {
  const best = new Map<string, { row: T; distance: number; order: number }>();
  guesses.forEach((row, order) => {
    const distance = (answer ? matchDistance(row.guess, answer, person) : null) ?? Infinity;
    const mine = best.get(row.viewer || row.name);
    // Keep each person's closest answer; when none of theirs match, keep their latest.
    if (!mine || distance < mine.distance || (distance === Infinity && mine.distance === Infinity)) best.set(row.viewer || row.name, { row, distance, order });
  });
  const all = [...best.values()];
  const correct = all.filter((x) => x.distance !== Infinity).sort((a, b) => a.distance - b.distance || a.order - b.order);
  const others = all.filter((x) => x.distance === Infinity).sort((a, b) => b.order - a.order);
  return {
    rows: [...correct, ...others].slice(0, SHOWN).map((x) => ({ ...x.row, ok: x.distance !== Infinity })),
    winners: correct.map((x) => x.row),
  };
}

// Shown in place of the question once it ends: the answer with its picture. With chat connected it also shows
// three chat answers and the winners. Pass guesses as null when chat is not connected.
export function RevealPanel({ design, answer, image, guesses, badges = NO_BADGES, person = false }: { design: OverlayDesign; answer: string | null; image: string; guesses: ChatAnswer[] | null; badges?: Badges; person?: boolean }) {
  const { rows, winners } = topAnswers(guesses ?? [], answer, person);
  const art = design.art.show && image;
  return (
    <div className="overlay-stage" style={designVars(design)}>
      <div className="top3-pop" aria-label="Answer">
        {answer && (
          <div className={`overlay-answer${design.orientation === "split" ? " is-split" : ""}`}>
            {art && (
              // eslint-disable-next-line @next/next/no-img-element -- official CDN or user-supplied URLs
              <img className="overlay-art" src={image} alt="" style={{ width: design.art.size, height: design.art.size }} />
            )}
            <div>
              <span>Answer</span>
              <strong>{answer}</strong>
            </div>
          </div>
        )}
        {guesses && (
          <>
            <p className="top3-eyebrow">Top answers from chat</p>
            {rows.length === 0 ? (
              <p className="board-empty">No chat answers for this question</p>
            ) : (
              <ol>
                {rows.map((g, i) => (
                  <li
                    key={g.id}
                    className={`top3-row${g.ok ? " is-correct" : " is-wrong"}`}
                    style={{ animationDelay: g.ok ? `${i * 250}ms` : `${i * 250}ms, ${FILTER_AT_MS}ms` }}
                  >
                    <span className="top3-name"><ViewerBadge badge={badges.get(g.name)} />{g.name}</span>
                    <span className="top3-guess">{g.guess}</span>
                  </li>
                ))}
              </ol>
            )}
            <div className={`reveal-winner${winners.length ? "" : " reveal-none"}`} style={{ animationDelay: `${WINNER_AT_MS}ms` }}>
              {winners.length ? (
                <>
                  <WinnerName>
                    {winners.slice(0, SHOWN).map((w, i) => (
                      <span key={w.id} className="winner-one"><ViewerBadge badge={badges.get(w.name)} />{w.name}{i < Math.min(winners.length, SHOWN) - 1 && ","}</span>
                    ))}
                    {winners.length > SHOWN && <span>+{winners.length - SHOWN} more</span>}
                  </WinnerName>
                  <span className="reveal-prize">{signedCoins(COINS_CORRECT)} Auric coins{winners.length > 1 ? " each" : ""}</span>
                </>
              ) : (
                "No winner"
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
