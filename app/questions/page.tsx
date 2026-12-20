import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { QuestionsDashboard } from "@/components/questions-dashboard";

export const metadata: Metadata = {
  title: "Question dashboard",
  description: "Add quiz questions and review submissions for QuizCast games.",
  robots: { index: false, follow: false },
};

export default function QuestionsPage() {
  return (
    <>
      <SiteHeader />
      <QuestionsDashboard />
    </>
  );
}
