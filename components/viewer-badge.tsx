"use client";

import { useEffect, useState } from "react";
import { listBadges, subscribeBadges, type Badge, type Badges } from "@/lib/coins";
import { isCloud } from "@/lib/store";

export const NO_BADGES: Badges = new Map();

// The badges viewers wear in this streamer's channel, kept up to date. Empty until the database supports them.
export function useBadges(ownerId: string): Badges {
  const [badges, setBadges] = useState<Badges>(NO_BADGES);
  useEffect(() => {
    if (!isCloud || !ownerId) return;
    let active = true;
    const load = () => listBadges(ownerId).then((b) => active && setBadges(b)).catch(() => {});
    load();
    const unsubscribe = subscribeBadges(ownerId, load);
    return () => {
      active = false;
      unsubscribe();
    };
  }, [ownerId]);
  return badges;
}

// A small picture or emoji before a viewer's name. Nothing when they wear none.
export function ViewerBadge({ badge }: { badge?: Badge }) {
  if (!badge || (!badge.image && !badge.emoji)) return null;
  return (
    <span className="viewer-badge" role="img" aria-label={badge.name} title={badge.name}>
      {/* eslint-disable-next-line @next/next/no-img-element -- streamer-supplied URLs */}
      {badge.image ? <img src={badge.image} alt="" /> : badge.emoji}
    </span>
  );
}
