import Link from "next/link";
import { EmptyState } from "@/components/empty-state";

export default function NotFound() {
  return (
    <main className="container">
      <EmptyState
        icon="?"
        title="This page is not in the arcade"
        body="The link may be old or mistyped. Head back to the games and pick one to play."
        action={<Link href="/" className="btn btn-primary">Back to games</Link>}
      />
    </main>
  );
}
