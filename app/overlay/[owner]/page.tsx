import { OverlayView } from "@/components/overlay-view";

export default async function OverlayPage({ params }: { params: Promise<{ owner: string }> }) {
  const { owner } = await params;
  return <OverlayView ownerId={owner} />;
}
