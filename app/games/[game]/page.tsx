import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLiveGame, GAMES } from "@/lib/config";
import { siteUrl } from "@/lib/site";
import { SiteHeader } from "@/components/site-header";
import { GameView } from "@/components/game-view";

export async function generateMetadata({ params }: { params: Promise<{ game: string }> }): Promise<Metadata> {
  const { game: gameId } = await params;
  const game = getLiveGame(gameId);
  if (!game) return { title: "Game not found" };
  const title = `${game.name} quiz`;
  // Search results cut descriptions at about 160 characters, so drop topics that do not fit.
  let modes = game.modes.map((m) => m.label.toLowerCase());
  const describe = () => `Free ${game.name} quiz on ${modes.join(", ")}. Play alone or live on stream, with answers from Twitch and YouTube chat.`;
  while (modes.length > 1 && describe().length > 160) modes = modes.slice(0, -1);
  const description = describe();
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

  const topics = game.modes.map((m) => m.label);
  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Games", item: `${siteUrl()}/` },
      { "@type": "ListItem", position: 2, name: `${game.name} quiz`, item: `${siteUrl()}/games/${game.id}` },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb) }} />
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
      <section className="home-soon" aria-labelledby="about-quiz">
        <h2 id="about-quiz">About the {game.name} quiz</h2>
        <p className="muted">
          A free {game.name}{game.short !== game.name ? ` (${game.short})` : ""} quiz you can play alone or run live on stream. Topics: {topics.join(", ")}.
          Each question has a timer and hints that unlock as it runs down.
        </p>
        <p className="muted">
          On stream, viewers type <strong>!quiz</strong> and their answer in Twitch or YouTube chat. Everyone who gets it right wins Auric coins,
          and an OBS overlay shows the question, the answer and the winners. <Link href="/">See how QuizCast works</Link>.
        </p>
      </section>
    </>
  );
}
