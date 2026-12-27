"use client";

import { useEffect, useState } from "react";
import { subscribeNotices, type CoinNotice } from "@/lib/coins";
import { designVars, type OverlayDesign } from "@/lib/design";

const SHOW_MS = 5000;
const MAX_WAITING = 8;

// Overlay replies to !coins, !redeem and !equip, one at a time. They sit at the edge the question card is not using.
export function CoinNotices({ ownerId, design }: { ownerId: string; design: OverlayDesign }) {
  const [queue, setQueue] = useState<CoinNotice[]>([]);
  const current = queue[0];

  useEffect(() => subscribeNotices(ownerId, (n) => setQueue((q) => (q.length < MAX_WAITING && !q.some((x) => x.id === n.id) ? [...q, n] : q))), [ownerId]);
  useEffect(() => {
    if (!current) return;
    const id = setTimeout(() => setQueue((q) => q.slice(1)), SHOW_MS);
    return () => clearTimeout(id);
  }, [current]);

  if (!current) return null;
  return (
    <div key={current.id} className={`coin-notice${design.position.y === "top" ? " is-bottom" : ""}${current.ok ? "" : " is-no"}`} style={designVars(design)} role="status">
      {/* eslint-disable-next-line @next/next/no-img-element -- streamer-supplied URLs */}
      {current.image ? <img src={current.image} alt="" /> : current.emoji && <span className="coin-emoji" aria-hidden="true">{current.emoji}</span>}
      <p>
        <strong>{current.name}</strong> {current.text}
        {current.detail && <span>{current.detail}</span>}
      </p>
    </div>
  );
}
