import type { ReactNode } from "react";

// One friendly empty/unavailable state, used wherever a page needs setup or sign-in.
export function EmptyState({ icon, title, body, action }: { icon: string; title: string; body: ReactNode; action?: ReactNode }) {
  return (
    <section className="empty-state" aria-live="polite">
      <span className="empty-icon" aria-hidden="true">{icon}</span>
      <h2>{title}</h2>
      <div className="muted empty-body">{body}</div>
      {action && <div className="empty-action">{action}</div>}
    </section>
  );
}
