"use client";

import { useState } from "react";

// The cover for a game card. Files in public/covers/<id>.jpg are used when present (add them only where
// the publisher has given permission). Otherwise the illustrated card public/games/<id>.svg is used, and if
// neither exists the card shows only its label.
export function GameCover({ id }: { id: string }) {
  const [step, setStep] = useState<"cover" | "card" | "none">("cover");
  if (step === "none") return null;
  const src = step === "cover" ? `/covers/${id}.jpg` : `/games/${id}.svg`;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- local files, one per game
    <img className="game-cover" src={src} alt="" onError={() => setStep(step === "cover" ? "card" : "none")} />
  );
}
