import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { DashboardView } from "@/components/dashboard-view";

export const metadata: Metadata = {
  title: "Streamer dashboard",
  description: "Pick a QuizCast game, copy your OBS overlay link and go live with a quiz.",
  alternates: { canonical: "/dashboard" },
  openGraph: { title: "Streamer dashboard · QuizCast", description: "Pick a QuizCast game, copy your OBS overlay link and go live with a quiz.", url: "/dashboard" },
};

export default function DashboardPage() {
  return (
    <>
      <SiteHeader />
      <DashboardView />
    </>
  );
}
