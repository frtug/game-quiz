import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { HomeView } from "@/components/home-view";
import { FamilyTools } from "@/components/family-tools";
import { CHAT_COMMANDS, FAQ, FEATURES, SITE, siteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: { absolute: `${SITE.name} · Live chat quiz for Twitch and YouTube streamers` },
  description: SITE.description,
  alternates: { canonical: "/" },
  openGraph: { title: `${SITE.name} · Live chat quiz for Twitch and YouTube streamers`, description: SITE.description, url: "/" },
};

const app = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: SITE.name,
  url: siteUrl(),
  description: SITE.description,
  applicationCategory: "GameApplication",
  operatingSystem: "Any (web browser)",
  browserRequirements: "Requires a modern web browser",
  featureList: FEATURES,
  isAccessibleForFree: true,
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
};

const faq = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ.map((item) => ({
    "@type": "Question",
    name: item.q,
    acceptedAnswer: { "@type": "Answer", text: item.a },
  })),
};

export default function HomePage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify([app, faq]) }} />
      <SiteHeader />
      <HomeView />
      <FamilyTools />
      <section className="home-soon" aria-labelledby="live-chat-title">
        <h2 id="live-chat-title">Winners picked automatically from YouTube and Twitch chat</h2>
        <p className="muted">QuizCast reads your YouTube and Twitch chat during each question, accepts small typos, and shows everyone who got it right on your overlay. Each correct answer wins 1,000 Auric coins and each wrong one costs 250.</p>
        <ol className="muted">
          <li>Sign in and open Account settings, then Chat connection.</li>
          <li>Add your StreamElements overlay token, one for each channel (Twitch, YouTube). Press Test chat to check messages arrive.</li>
          <li>Keep the quiz page open while you run a quiz. Viewers type <strong>!quiz your answer</strong> in chat.</li>
          <li>Add your overlay page as a browser source in OBS.</li>
        </ol>
      </section>
      <section className="home-soon" aria-labelledby="coins-title">
        <h2 id="coins-title">Coins, badges and rewards that keep viewers playing</h2>
        <p className="muted">Viewers collect Auric coins across your streams. Badges appear next to their name as their total grows, at no cost, so everyone can see who plays the most. The coins stay theirs to spend on rewards you choose.</p>
        <table className="command-table">
          <caption>What viewers type in chat</caption>
          <tbody>
            {CHAT_COMMANDS.map((c) => (
              <tr key={c.command}><th scope="row"><code>{c.command}</code></th><td>{c.does}</td></tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="home-faq" aria-labelledby="faq-title">
        <h2 id="faq-title">About QuizCast</h2>
        <div className="faq-list">
          {FAQ.map((item) => (
            <details key={item.q} className="faq-item">
              <summary>{item.q}</summary>
              <p className="muted">{item.a}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
