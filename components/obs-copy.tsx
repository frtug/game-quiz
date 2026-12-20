"use client";

import { isCloud } from "@/lib/store";
import { useAuth, useToast } from "./providers";

// One copy icon in the top bar. Copies this account's OBS overlay link, the same for every quiz.
export function ObsCopy() {
  const { user, openAuth } = useAuth();
  const toast = useToast();

  if (!isCloud) return null;

  const label = user ? "Copy OBS overlay link" : "Sign in to get your OBS overlay link";

  return (
    <button
      type="button"
      className="btn btn-ghost obs-copy"
      aria-label={label}
      data-tip={user ? "Copy your OBS overlay link. Add it in OBS as a Browser Source, 1920 × 1080." : "Sign in to get your OBS overlay link"}
      data-tip-below
      onClick={async () => {
        if (!user) {
          openAuth();
          return;
        }
        const url = `${window.location.origin}/overlay/${user.id}`;
        try {
          await navigator.clipboard.writeText(url);
          toast("OBS overlay link copied. Add it as a Browser Source, 1920 × 1080.", "success");
        } catch {
          toast("Could not copy. Open the dashboard to copy the link.", "error");
        }
      }}
    >
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="4" width="18" height="12" rx="2" />
        <path d="M8 20h8M12 16v4" />
        <circle cx="12" cy="10" r="2.5" />
      </svg>
      <span className="obs-copy-label">OBS</span>
    </button>
  );
}
