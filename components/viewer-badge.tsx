"use client";

import { useEffect, useState } from "react";
import { loadBoard, type Badge, type Badges } from "@/lib/coins";
import { isCloud } from "@/lib/store";
import type { Guess } from "@/lib/types";

export const NO_BADGES: Badges = new Map();

// Everyone's badges for the overlays. Reloads when a question changes and again once its answers are scored,
// not on every chat message.
export function useBadges(ownerId: string, roundId: string, guesses: Guess[]): Badges {
  const [badges, setBadges] = useState<Badges>(NO_BADGES);
  const scored = guesses.filter((g) => g.correct || g.coins != null).length;
  useEffect(() => {
    if (!isCloud || !ownerId) return;
    let active = true;
    const id = setTimeout(() => loadBoard(ownerId).then((b) => active && setBadges(b.badges)).catch(() => {}), 300);
    return () => {
      active = false;
      clearTimeout(id);
    };
  }, [ownerId, roundId, scored]);
  return badges;
}

// A small picture or emoji before a viewer's name. Nothing when they have none.
export function ViewerBadge({ badge }: { badge?: Badge }) {
  if (!badge || (!badge.image && !badge.emoji)) return null;
  return (
    <span className="viewer-badge" role="img" aria-label={badge.name} title={badge.name}>
      {/* eslint-disable-next-line @next/next/no-img-element -- streamer-supplied URLs */}
      {badge.image ? <img src={badge.image} alt="" /> : badge.emoji}
    </span>
  );
}
