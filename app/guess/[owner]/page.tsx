import type { Metadata } from "next";
import { GuessView } from "@/components/guess-view";

// Private viewer page for one streamer; keep it out of search results.
export const metadata: Metadata = {
  title: "Chat guess",
  robots: { index: false, follow: false },
};

export default async function GuessPage({ params }: { params: Promise<{ owner: string }> }) {
  const { owner } = await params;
  return <GuessView ownerId={owner} />;
}
