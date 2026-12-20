import type { Metadata } from "next";
import { OverlayView } from "@/components/overlay-view";

// OBS browser source; not a page for search engines.
export const metadata: Metadata = {
  title: "Overlay",
  robots: { index: false, follow: false },
};

export default async function OverlayPage({ params }: { params: Promise<{ owner: string }> }) {
  const { owner } = await params;
  return <OverlayView ownerId={owner} />;
}
