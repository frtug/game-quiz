import { GAMES } from "@/lib/config";
import { CHAT_COMMANDS, FAQ, FEATURES, SITE, siteUrl } from "@/lib/site";

// A plain-text summary for AI assistants and answer engines (see llmstxt.org).
export function GET() {
  const base = siteUrl();
  const live = GAMES.filter((g) => g.status === "live");
  const body = [
    `# ${SITE.name}`,
    "",
    `> ${SITE.description}`,
    "",
    "## Features",
    ...FEATURES.map((f) => `- ${f}`),
    "",
    "## Chat commands for viewers",
    ...CHAT_COMMANDS.map((c) => `- \`${c.command}\`: ${c.does}`),
    "",
    "## Pages",
    `- [Play a quiz](${base}/): pick a game and start a quiz.`,
    ...live.map((g) => `- [${g.name} quiz](${base}/games/${g.id}): ${g.desc}`),
    `- [Streamer dashboard](${base}/dashboard): choose a game and copy the OBS overlay link.`,
    `- [Support QuizCast](${base}/donate): optional tips. The site is free to use.`,
    "",
    "## Frequently asked questions",
    ...FAQ.flatMap((f) => [`**${f.q}**`, f.a, ""]),
  ].join("\n");
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
