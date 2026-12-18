"use client";

import { isCloud } from "@/lib/store";
import { useAuth } from "./providers";

export function AccountButton() {
  const { user, openAuth, signOut } = useAuth();
  const label = !isCloud ? "Demo mode" : user ? user.email ?? "Signed in" : "Sign in";
  const onClick = () => {
    if (user && isCloud) signOut();
    else openAuth();
  };
  return (
    <button className="btn btn-ghost" type="button" onClick={onClick} title={user && isCloud ? "Sign out" : undefined}>
      {label}
    </button>
  );
}
