import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { DonateView } from "@/components/donate-view";

export const metadata: Metadata = {
  title: "Support QuizCast",
  description: "Support QuizCast with a tip by UPI, PayPal or Buy me a coffee. QuizCast is free to use.",
  alternates: { canonical: "/donate" },
  openGraph: { title: "Support QuizCast", description: "Support QuizCast with a tip by UPI, PayPal or Buy me a coffee. QuizCast is free to use.", url: "/donate" },
};

export default function DonatePage() {
  return (
    <>
      <SiteHeader />
      <main className="container donate-page">
        <p className="eyebrow">Free, no ads</p>
        <h1>Support QuizCast</h1>
        <p className="muted">
          QuizCast is free to use. A small tip keeps new games, questions and tools coming.
        </p>
        <DonateView />
      </main>
    </>
  );
}
