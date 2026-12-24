import type { Metadata } from "next";
import { AnswersOverlay } from "@/components/leaderboard-views";

// OBS browser source; not a page for search engines.
export const metadata: Metadata = {
  title: "Answers overlay",
  robots: { index: false, follow: false },
};

export default async function AnswersPage({ params }: { params: Promise<{ owner: string }> }) {
  const { owner } = await params;
  return <AnswersOverlay ownerId={owner} />;
}
