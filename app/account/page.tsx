import { SiteHeader } from "@/components/site-header";
import { AccountView } from "@/components/account-view";

export default function AccountPage() {
  return (
    <>
      <SiteHeader />
      <main className="container account-page">
        <p className="eyebrow">Your account</p>
        <h1>Account settings</h1>
        <AccountView />
      </main>
    </>
  );
}
