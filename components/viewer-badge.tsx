"use client";

import { useEffect, useRef, useState } from "react";
import { badgeNotice, earnedBadges, loadBoard, type Badge, type Badges, type CoinNotice } from "@/lib/coins";
import { isCloud } from "@/lib/store";
import type { Guess } from "@/lib/types";

export const NO_BADGES: Badges = new Map();

// Everyone's badges for the overlays. Reloads when a question changes and again once its answers are scored,
// not on every chat message. onEarned gets a celebration for each badge won since the last load.
export function useBadges(ownerId: string, roundId: string, guesses: Guess[], onEarned?: (celebrations: CoinNotice[]) => void): Badges {
  const before = useRef<Map<string, number> | null>(null); // each name's highest total at the last load
  const report = useRef(onEarned);
  useEffect(() => {
    report.current = onEarned;
  });
  const [badges, setBadges] = useState<Badges>(NO_BADGES);
  const scored = guesses.filter((g) => g.correct || g.coins != null).length;
  useEffect(() => {
    if (!isCloud || !ownerId) return;
    let active = true;
    const load = async () => {
      const board = await loadBoard(ownerId);
      if (!active) return;
      setBadges(board.badges);
      // The first load only sets the starting point, so refreshing the overlay never repeats a celebration.
      const earned = before.current ? earnedBadges(board.tiers, before.current, board.everyone) : [];
      before.current = new Map(board.everyone.map((r) => [r.name, r.best]));
      if (earned.length) report.current?.(earned.map((e) => badgeNotice(e.badge, e.names)));
    };
    const id = setTimeout(() => load().catch(() => {}), 300);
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
