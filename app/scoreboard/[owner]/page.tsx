import type { Metadata } from "next";
import { ScoreboardView } from "@/components/leaderboard-views";

export const metadata: Metadata = {
  title: "Scoreboard",
  description: "Auric coins won by answering quiz questions in chat.",
  // Lists viewers' chat names, so it is shared by link and kept out of search results.
  robots: { index: false, follow: false },
};

export default async function ScoreboardPage({ params }: { params: Promise<{ owner: string }> }) {
  const { owner } = await params;
  return <ScoreboardView ownerId={owner} />;
}
