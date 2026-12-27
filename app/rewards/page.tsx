import type { Metadata } from "next";
import { siteUrl } from "@/lib/site";
import { SiteHeader } from "@/components/site-header";
import { RewardsView } from "@/components/rewards-view";

export const metadata: Metadata = {
  title: "Rewards",
  description: "Collectibles your viewers can redeem with Auric coins.",
  robots: { index: false, follow: false },
};

export default function RewardsPage() {
  return (
    <>
      <SiteHeader />
      <RewardsView site={siteUrl()} />
    </>
  );
}
