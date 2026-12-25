import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { AccountView } from "@/components/account-view";
import { MyQuestions } from "@/components/my-questions";
import { ChatConnection } from "@/components/chat-connection";

export const metadata: Metadata = {
  title: "Account settings",
  description: "Manage your QuizCast profile, sign-in and sessions.",
  robots: { index: false, follow: false },
};

export default function AccountPage() {
  return (
    <>
      <SiteHeader />
      <main className="container account-page">
        <p className="eyebrow">Your account</p>
        <h1>Account settings</h1>
        <AccountView />
        <ChatConnection />
        <MyQuestions />
      </main>
    </>
  );
}
