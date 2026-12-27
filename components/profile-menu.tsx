"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { isCloud, providerLabel } from "@/lib/store";
import { useAuth } from "./providers";

// Top-right account control. Signed out: a Sign in button. Signed in: an avatar that opens the profile panel.
export function ProfileMenu() {
  const { user, openAuth, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  // Close on outside click or Escape.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!isCloud) {
    return (
      <button className="btn btn-ghost profile-demo" type="button" onClick={openAuth} aria-label="Demo mode: sign in to save your data" data-tip="Demo mode: data stays in this browser. Click to learn more." data-tip-below>
        <span className="profile-demo-full">Demo mode</span>
        <span className="profile-demo-short" aria-hidden="true">Demo</span>
      </button>
    );
  }

  if (!user) {
    return (
      <button className="btn btn-primary btn-sm" type="button" onClick={openAuth}>
        Sign in
      </button>
    );
  }

  const shown = user.name || user.email || "Signed in";
  const initial = (shown[0] ?? "?").toUpperCase();

  return (
    <div className="profile" ref={boxRef}>
      <button
        type="button"
        className="profile-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="avatar">{initial}</span>
        <span className="profile-name">{shown}</span>
      </button>

      {open && (
        <div className="profile-panel" role="menu">
          <div className="profile-head">
            <span className="avatar avatar-lg">{initial}</span>
            <div>
              <strong>{user.name || "Your account"}</strong>
              <span className="muted small profile-email">{user.email}</span>
              <span className="badge badge-soft profile-method">{providerLabel(user.provider)}</span>
            </div>
          </div>
          <Link href="/account" className="profile-item" role="menuitem" onClick={() => setOpen(false)}>
            Account settings
          </Link>
          <Link href="/dashboard" className="profile-item" role="menuitem" onClick={() => setOpen(false)}>
            Streamer dashboard
          </Link>
          <Link href="/questions" className="profile-item" role="menuitem" onClick={() => setOpen(false)}>
            Question dashboard
          </Link>
          <Link href="/rewards" className="profile-item" role="menuitem" onClick={() => setOpen(false)}>
            Rewards
          </Link>
          <Link href="/design" className="profile-item" role="menuitem" onClick={() => setOpen(false)}>
            Overlay designer
          </Link>
          <button
            type="button"
            className="profile-item profile-danger"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              signOut();
            }}
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
