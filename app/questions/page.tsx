import { SiteHeader } from "@/components/site-header";
import { QuestionsDashboard } from "@/components/questions-dashboard";

export const metadata = {
  title: "Question dashboard · QuizCast",
};

export default function QuestionsPage() {
  return (
    <>
      <SiteHeader />
      <QuestionsDashboard />
    </>
  );
}
