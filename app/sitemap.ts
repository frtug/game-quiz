import type { MetadataRoute } from "next";
import { GAMES } from "@/lib/config";
import { siteUrl } from "@/lib/site";

// Only public, indexable pages. Private pages (account, designer, overlay, chat viewer) are excluded.
export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  const now = new Date();
  const games = GAMES.filter((g) => g.status === "live").map((g) => ({
    url: `${base}/games/${g.id}`,
    lastModified: now,
    changeFrequency: "weekly" as const,
    priority: 0.9,
  }));
  return [
    { url: `${base}/`, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/dashboard`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { url: `${base}/donate`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    ...games,
  ];
}
