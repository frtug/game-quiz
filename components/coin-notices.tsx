"use client";

import { useEffect, useRef, useState } from "react";
import { subscribeNotices, type CoinNotice } from "@/lib/coins";
import { designVars, type OverlayDesign } from "@/lib/design";

const SHOW_MS = 5000;
const MAX_WAITING = 8;

// Overlay replies to !coins and !redeem, one at a time. They sit at the edge the question card is not using.
export function CoinNotices({ ownerId, design }: { ownerId: string; design: OverlayDesign }) {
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
  useEffect(() => {
    if (!current) return;
    const id = setTimeout(() => setQueue((q) => q.slice(1)), SHOW_MS);
    return () => clearTimeout(id);
  }, [current]);

  if (!current) return null;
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
