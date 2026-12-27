import type { Metadata } from "next";
import { ScoreboardView } from "@/components/leaderboard-views";

export const metadata: Metadata = {
  title: "Scoreboard",
  description: "Auric coins won by answering quiz questions in chat.",
};

export default async function ScoreboardPage({ params }: { params: Promise<{ owner: string }> }) {
  const { owner } = await params;
  return <ScoreboardView ownerId={owner} />;
}
