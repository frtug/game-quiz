import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { HomeView } from "@/components/home-view";
import { FAQ, SITE, siteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: { absolute: `${SITE.name} · Live quiz overlay for game streamers` },
  description: SITE.description,
  alternates: { canonical: "/" },
  openGraph: { title: `${SITE.name} · Live quiz overlay for game streamers`, description: SITE.description, url: "/" },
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
      <section className="home-faq" aria-labelledby="faq-title">
        <p className="eyebrow">Questions and answers</p>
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
