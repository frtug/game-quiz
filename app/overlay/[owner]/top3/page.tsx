import type { Metadata } from "next";
import { Top3Overlay } from "@/components/leaderboard-views";

// OBS browser source; not a page for search engines.
export const metadata: Metadata = {
  title: "Top 3 overlay",
  robots: { index: false, follow: false },
};

export default async function Top3Page({ params }: { params: Promise<{ owner: string }> }) {
  const { owner } = await params;
  return <Top3Overlay ownerId={owner} />;
}
