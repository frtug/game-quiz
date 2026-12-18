"use client";

import { useEffect, useState } from "react";
import { isCloud, type AuthUser } from "@/lib/store";
import { useToast } from "./providers";

type Props = {
  enabled: boolean;
  onToggle: (on: boolean) => void;
  user: AuthUser;
  onSignIn: () => void;
};

export function OverlayPanel({ enabled, onToggle, user, onSignIn }: Props) {
  const toast = useToast();
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);

  const url = user ? `${origin}/overlay/${user.id}` : "";

  return (
    <div className="panel overlay-panel">
      <div className="panel-head">
        <h3>OBS overlay</h3>
        {user && isCloud && (
          <label className="switch">
            <input type="checkbox" checked={enabled} onChange={(e) => onToggle(e.target.checked)} />
            <span>{enabled ? "Live" : "Off"}</span>
          </label>
        )}
      </div>

      {!isCloud && (
        <p className="muted small">Overlays need Supabase configured. Players can still use the quiz here.</p>
      )}

      {isCloud && !user && (
        <>
          <p className="muted small">Sign in to send the quiz to your OBS overlay. Playing does not need an account.</p>
          <button className="btn btn-primary btn-sm btn-block" type="button" onClick={onSignIn}>Sign in to send</button>
        </>
      )}

      {isCloud && user && (
        <>
          <p className="muted small">
            {enabled
              ? "Each question, hint and answer is being sent to your overlay."
              : "Turn this on to send the live quiz to OBS."}
          </p>
          <div className="copy-row">
            <input className="input small" readOnly value={url} aria-label="Overlay URL" onFocus={(e) => e.currentTarget.select()} />
            <button
              className="btn btn-sm"
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(url);
                toast("Overlay URL copied", "success");
              }}
            >
              Copy
            </button>
          </div>
          <p className="muted small">
            In OBS add a Browser Source with this URL, 1920 × 1080. The background is transparent.
          </p>
        </>
      )}
    </div>
  );
}
