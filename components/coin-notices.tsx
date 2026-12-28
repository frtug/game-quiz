"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { subscribeNotices, type BadgeWinner, type CoinNotice } from "@/lib/coins";
import { effectByName, findEffect, type ScreenEffect as Effect } from "@/lib/effects";
import { playFanfare, playLow, playNuke, playSad } from "@/lib/sound";
import { ScreenEffect } from "./screen-effect";
import { designVars, type OverlayDesign } from "@/lib/design";

// What the quiz is showing: a question, the answer panel, or nothing.
export type OverlayPhase = "question" | "reveal" | "clear";
type Popup = { id: string; notice?: CoinNotice; winners?: BadgeWinner[]; show?: { name: string; emoji: string; effect?: Effect } }; // show: fills the screen

const SHOW_MS = 5000;
const CELEBRATE_MS = 3000;
const EFFECT_MS = 5000;
const STYLE_MS: Partial<Record<Effect["style"], number>> = { spot: 3000, nuke: 4000 };
const LEAVE_MS = 400;
const MAX_WAITING = 8;
const SOUNDS = { happy: playFanfare, sad: playSad, low: playLow, nuke: playNuke };

// The item a reply is about, when somebody just redeemed one. A quiz page opened before the last update sends only the text.
function redeemed(n: CoinNotice): Popup["show"] {
  const name = n.item ?? (n.ok ? n.text.match(/^redeemed (.+)$/)?.[1] : undefined);
  if (!name) return undefined;
  const effect = findEffect(n.effect) ?? effectByName(name);
  return { name, emoji: n.emoji || effect?.emoji || "🎉", effect };
}

// Overlay replies to !coins and !redeem and badge celebrations, one at a time.
// Replies sit at the edge the question card is not using. Celebrations and screen effects wait for the answer panel to finish.
export function CoinNotices({ ownerId, design, earned, phase }: { ownerId: string; design: OverlayDesign; earned: BadgeWinner[]; phase: OverlayPhase }) {
  const [queue, setQueue] = useState<Popup[]>([]);
  const [current, setCurrent] = useState<Popup | null>(null);

  // Ids already shown, because two open quiz pages can send the same reply.
  const seen = useRef(new Set<string>());

  useEffect(
    () =>
      subscribeNotices(ownerId, (n) => {
        if (seen.current.has(n.id)) return;
        seen.current.add(n.id);
        const popup: Popup = n.badge ? { id: n.id, winners: [{ name: n.name, badge: { name: n.text, emoji: n.emoji ?? "", image: n.image } }] } : { id: n.id, notice: n, show: redeemed(n) };
        setQueue((q) => (q.length < MAX_WAITING ? [...q, popup] : q));
      }),
    [ownerId]
  );
  // Celebrations go first and are never dropped.
  useEffect(() => {
    if (earned.length) setQueue((q) => [{ id: crypto.randomUUID(), winners: earned }, ...q]);
  }, [earned]);

  useEffect(() => {
    if (current) return;
    const next = queue.find((p) => !((p.winners || p.show) && phase === "reveal"));
    if (!next) return;
    setCurrent(next);
    setQueue((q) => q.filter((p) => p !== next));
  }, [queue, current, phase]);
  useEffect(() => {
    if (!current) return;
    if (current.winners) playFanfare();
    if (current.show) SOUNDS[current.show.effect?.sound ?? "happy"]();
    const id = setTimeout(() => setCurrent(null), current.winners ? CELEBRATE_MS : current.show ? ((current.show.effect && STYLE_MS[current.show.effect.style]) ?? EFFECT_MS) : SHOW_MS);
    return () => clearTimeout(id);
  }, [current]);

  if (current?.winners) return <BadgeCelebration key={current.id} winners={current.winners} design={design} />;
  const notice = current?.notice;
  if (!notice) return null;
  const free = design.position.y === "top" ? "bottom" : "top"; // the half of the screen the question card is not in
  return (
    <>
    {current?.show && <ScreenEffect key={`fx-${notice.id}`} {...current.show} place={phase === "clear" ? "middle" : free} />}
    <div key={notice.id} className={`coin-notice${design.position.y === "top" ? " is-bottom" : ""}${notice.ok ? "" : " is-no"}${current.show?.effect?.says ? " is-loud" : ""}`} style={designVars(design)} role="status">
      {/* eslint-disable-next-line @next/next/no-img-element -- streamer-supplied URLs */}
      {notice.image && <img src={notice.image} alt="" />}
      <p>
        <strong>{notice.name}</strong> {current.show?.effect?.says ?? notice.text}
        {notice.detail && <span>{notice.detail}</span>}
      </p>
    </div>
    </>
  );
}

const CONFETTI = Array.from({ length: 14 }, (_, i) => i);
const MAX_WINNERS = 4;

// "Congratulations!" with everyone who earned a badge on the last question: a small card in the top right corner,
// or the bottom right when the question card is up there.
function BadgeCelebration({ winners, design }: { winners: BadgeWinner[]; design: OverlayDesign }) {
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setLeaving(true), CELEBRATE_MS - LEAVE_MS);
    return () => clearTimeout(id);
  }, []);
  const shown = winners.slice(0, MAX_WINNERS);
  const more = winners.length - shown.length;
  const low = design.position.x === "right" && design.position.y === "top";
  return (
    <div
      className={`badge-party${low ? " is-bottom" : ""}${leaving ? " is-leaving" : ""}`}
      style={designVars(design)}
      role="status"
    >
      <span className="badge-party-confetti" aria-hidden="true">
        {CONFETTI.map((i) => (
          <i key={i} style={{ "--x": `${((i * 137) % 100) - 50}`, "--d": `${(i % 7) * 0.09}s`, "--r": `${(i * 83) % 360}deg` } as CSSProperties} />
        ))}
      </span>
      <p className="badge-party-title">Congratulations!</p>
      <ul>
        {shown.map((w, i) => (
          <li key={w.name} style={{ "--d": `${i * 0.08}s` } as CSSProperties}>
            {/* eslint-disable-next-line @next/next/no-img-element -- streamer-supplied URLs */}
            <span className="badge-party-art" aria-hidden="true">{w.badge.image ? <img src={w.badge.image} alt="" /> : w.badge.emoji}</span>
            <strong>{w.name}</strong>
            <span>earned <b>{w.badge.name}</b></span>
          </li>
        ))}
      </ul>
      {more > 0 && <p className="badge-party-more">and {more} more</p>}
    </div>
  );
}
