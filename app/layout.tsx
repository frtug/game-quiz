import type { Metadata, Viewport } from "next";
// Anybody sets headlines and timers, Onest everything else. Inter stays available for overlay designs that use it.
import "@fontsource-variable/anybody/wdth.css";
import "@fontsource-variable/onest/wght.css";
import "@fontsource-variable/inter";
import "./globals.css";
import "./overlay.css";
import { Providers } from "@/components/providers";
import { SITE, siteUrl } from "@/lib/site";
import { CoinCommands } from "@/components/coin-commands";
import { SiteFooter } from "@/components/site-footer";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Analytics } from "@vercel/analytics/next";

const base = siteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(base),
  applicationName: SITE.name,
  title: {
    default: `${SITE.name} · ${SITE.tagline}`,
    template: `%s · ${SITE.name}`,
  },
  description: SITE.description,
  keywords: SITE.keywords,
  category: "games",
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
  },
  openGraph: {
    type: "website",
    siteName: SITE.name,
    locale: SITE.locale,
    title: `${SITE.name} · ${SITE.tagline}`,
    description: SITE.description,
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE.name} · ${SITE.tagline}`,
    description: SITE.description,
  },
  appleWebApp: { capable: true, title: SITE.name, statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#17122b",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

// Structured data that describes the site to search engines and answer engines.
const organization = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: SITE.name,
  url: base,
  logo: `${base}/icons/icon-512.png`,
  description: SITE.description,
};

const website = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: SITE.name,
  url: base,
  description: SITE.description,
  inLanguage: "en",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify([organization, website]) }} />
        <Providers>
          {children}
          <CoinCommands />
          <SiteFooter />
        </Providers>
        <SpeedInsights />
        <Analytics />
      </body>
    </html>
  );
}

