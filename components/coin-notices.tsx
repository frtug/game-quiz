"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { subscribeNotices, type CoinNotice } from "@/lib/coins";
import { playFanfare } from "@/lib/sound";
import { designVars, type OverlayDesign } from "@/lib/design";

const SHOW_MS = 5000;
const CELEBRATE_MS = 7000;
const MAX_WAITING = 8;

// Overlay replies to !coins and !redeem and badge celebrations, one at a time. They sit at the edge the question card is not using.
export function CoinNotices({ ownerId, design, celebrations }: { ownerId: string; design: OverlayDesign; celebrations: CoinNotice[] }) {
  const [queue, setQueue] = useState<CoinNotice[]>([]);
  const current = queue[0];

  // Ids already shown, because two open quiz pages can send the same reply.
  const seen = useRef(new Set<string>());

  useEffect(
    () =>
      subscribeNotices(ownerId, (n) => {
        if (seen.current.has(n.id)) return;
        seen.current.add(n.id);
        setQueue((q) => (q.length < MAX_WAITING ? [...q, n] : q));
      }),
    [ownerId]
  );
  // Celebrations go right after whatever is showing, and are never dropped.
  useEffect(() => {
    if (celebrations.length) setQueue((q) => [...q.slice(0, 1), ...celebrations, ...q.slice(1)]);
  }, [celebrations]);
  useEffect(() => {
    if (!current) return;
    if (current.badge) playFanfare();
    const id = setTimeout(() => setQueue((q) => q.slice(1)), current.badge ? CELEBRATE_MS : SHOW_MS);
    return () => clearTimeout(id);
  }, [current]);

  if (!current) return null;
  if (current.badge) return <BadgeCelebration key={current.id} notice={current} design={design} />;
  return (
    <div key={current.id} className={`coin-notice${design.position.y === "top" ? " is-bottom" : ""}${current.ok ? "" : " is-no"}`} style={designVars(design)} role="status">
      {/* eslint-disable-next-line @next/next/no-img-element -- streamer-supplied URLs */}
      {current.image && <img src={current.image} alt="" />}
      <p>
        <strong>{current.name}</strong> {current.text}
        {current.detail && <span>{current.detail}</span>}
      </p>
    </div>
  );
}

const CONFETTI = Array.from({ length: 28 }, (_, i) => i);

// "Congratulations!" with the viewer's name and their new badge.
function BadgeCelebration({ notice, design }: { notice: CoinNotice; design: OverlayDesign }) {
  return (
    <div className={`badge-party${design.position.y === "top" ? " is-bottom" : ""}`} style={designVars(design)} role="status">
      <span className="badge-party-confetti" aria-hidden="true">
        {CONFETTI.map((i) => (
          <i key={i} style={{ "--x": `${((i * 137) % 100) - 50}`, "--d": `${(i % 7) * 0.09}s`, "--r": `${(i * 83) % 360}deg` } as CSSProperties} />
        ))}
      </span>
      {/* eslint-disable-next-line @next/next/no-img-element -- streamer-supplied URLs */}
      <span className="badge-party-art" aria-hidden="true">{notice.image ? <img src={notice.image} alt="" /> : notice.emoji}</span>
      <p>
        <span className="badge-party-title">Congratulations!</span>
        <strong>{notice.name}</strong>
        <span>earned the badge <b>{notice.text}</b></span>
      </p>
    </div>
  );
}
