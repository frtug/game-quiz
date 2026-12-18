import { GuessView } from "@/components/guess-view";

export default async function GuessPage({ params }: { params: Promise<{ owner: string }> }) {
  const { owner } = await params;
  return <GuessView ownerId={owner} />;
}
