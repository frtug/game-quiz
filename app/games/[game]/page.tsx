import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLiveGame, GAMES } from "@/lib/config";
import { SiteHeader } from "@/components/site-header";
import { GameView } from "@/components/game-view";

export async function generateMetadata({ params }: { params: Promise<{ game: string }> }): Promise<Metadata> {
  const { game: gameId } = await params;
  const game = getLiveGame(gameId);
  if (!game) return { title: "Game not found" };
  const modes = game.modes.map((m) => m.label.toLowerCase()).join(", ");
  const title = `${game.name} quiz`;
  const description = `Run a live ${game.name} quiz on stream. Quiz questions on ${modes}, with an OBS overlay that shows the question, hints and answer while chat guesses.`;
  return {
    title,
    description,
    alternates: { canonical: `/games/${game.id}` },
    openGraph: { title: `${title} · QuizCast`, description, url: `/games/${game.id}` },
    twitter: { title: `${title} · QuizCast`, description },
  };
}

export function generateStaticParams() {
  return GAMES.filter((g) => g.status === "live").map((g) => ({ game: g.id }));
}

export default async function GamePage({
  params,
  searchParams,
}: {
  params: Promise<{ game: string }>;
  searchParams: Promise<{ mode?: string }>;
}) {
  const { game: gameId } = await params;
  const { mode } = await searchParams;
  const game = getLiveGame(gameId);
  if (!game) notFound();

  return (
    <>
      <SiteHeader
        crumbs={
          <nav className="crumbs" aria-label="Breadcrumb">
            <a href="/">Games</a>
            <span aria-hidden="true">/</span>
            <span>{game.name}</span>
          </nav>
        }
      />
      <GameView game={game} initialMode={game.modes.some((m) => m.id === mode) ? mode! : "all"} />
    </>
  );
}
