import { notFound } from "next/navigation";
import { getLiveGame, GAMES } from "@/lib/config";
import { SiteHeader } from "@/components/site-header";
import { GameView } from "@/components/game-view";

export function generateStaticParams() {
  return GAMES.filter((g) => g.status === "live").map((g) => ({ game: g.id }));
}

export default async function GamePage({ params }: { params: Promise<{ game: string }> }) {
  const { game: gameId } = await params;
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
      <GameView game={game} />
    </>
  );
}
