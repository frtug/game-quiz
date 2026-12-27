"use client";

import { useEffect, useState } from "react";
import { hintUnlockAt } from "@/lib/config";
import { CHAT_CTA, DEFAULT_DESIGN, type OverlayDesign, type OverlayValues } from "@/lib/design";
import { OverlayScene } from "./overlay-scene";
import { RevealPanel } from "./reveal-panel";

// Home page demo: the real overlay card, running short sample rounds on a loop.
const SECONDS = 20;
const REVEAL = 7;
const ROUNDS = [
  { mode: "Mobs", prompt: "Which hostile mob explodes when it gets close to a player?", answer: "Creeper", hints: ["Starts with a C", "One word", "7 letters"], guesses: [["pixelmoth", "creeper"], ["ines", "zombie"], ["gravelpit", "enderman"]] },
  { mode: "Places", prompt: "What is the name of the fictional city in Resident Evil 2 and 3?", answer: "Raccoon City", hints: ["Starts with an R", "Two words", "11 letters"], guesses: [["gravelpit", "racoon city"], ["pixelmoth", "umbrella"], ["tomas_r", "silent hill"]] },
  { mode: "Gameplay", prompt: "What is the name of the bomb in VALORANT?", answer: "Spike", hints: ["Starts with an S", "One word", "5 letters"], guesses: [["tomas_r", "spike"], ["ines", "c4"], ["pixelmoth", "the bomb"]] },
];

const DESIGN: OverlayDesign = {
  ...DEFAULT_DESIGN,
  position: { x: "center", y: "top" },
  width: 620,
  border: { color: "#17100c", opacity: 100 },
  padding: 20,
  gap: 14,
  text: { ...DEFAULT_DESIGN.text, title: 27, body: 16 },
};

export function OverlayDemo() {
  const [tick, setTick] = useState(6);
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const length = SECONDS + REVEAL;
  const index = Math.floor(tick / length) % ROUNDS.length;
  const round = ROUNDS[index];
  const elapsed = tick % length;
  const left = SECONDS - elapsed;
  const done = left <= 0;
  const status = (i: number) => (elapsed >= hintUnlockAt(i, SECONDS) ? "shown" : "locked");

  const values: OverlayValues = {
    mode: round.mode, kind: "", index: index + 1, total: ROUNDS.length, prompt: round.prompt, description: "", image: "",
    hint1: round.hints[0], hint2: round.hints[1], hint3: round.hints[2],
    hint1_status: status(0), hint2_status: status(1), hint3_status: status(2),
    timer: done ? "" : left, timer_pct: done ? "" : (left / SECONDS) * 100, seconds: SECONDS,
    winner: "", answer: "", answer_label: "Answer", answer_image: "", cta: CHAT_CTA, chat: "on",
  };

  return (
    <div className="overlay-demo" role="img" aria-label="Example of the stream overlay: a question with a countdown, hints, the answer and the winner from chat">
      {done ? (
        <RevealPanel key={index} design={DESIGN} answer={round.answer} image="" guesses={round.guesses.map(([name, guess]) => ({ id: name, name, guess }))} />
      ) : (
        <OverlayScene key={index} design={DESIGN} values={values} />
      )}
    </div>
  );
}
