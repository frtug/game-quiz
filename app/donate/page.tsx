import { SiteHeader } from "@/components/site-header";
import { DonateView } from "@/components/donate-view";

export const metadata = {
  title: "Support QuizCast",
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
