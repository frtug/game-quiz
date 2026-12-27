"use client";

import { useEffect, useRef } from "react";

const CHECK_MS = 60_000;
const KEY = "quizcast-updated-to";

// OBS keeps a browser source open for days, so without this it runs the old overlay until somebody refreshes it by hand.
// Reloads once when a newer version is live. ready: false holds it back, for example while a question is on screen.
export function useAutoUpdate(ready = true) {
  const canReload = useRef(ready);
  useEffect(() => {
    canReload.current = ready;
  }, [ready]);
  useEffect(() => {
    const mine = process.env.APP_VERSION;
    if (!mine) return;
    const check = async () => {
      try {
        const { version } = await (await fetch("/api/version", { cache: "no-store" })).json();
        // Never reload twice for the same version, in case a cache keeps serving the old page.
        if (!version || version === mine || !canReload.current || sessionStorage.getItem(KEY) === version) return;
        sessionStorage.setItem(KEY, version);
        location.reload();
      } catch {
        // Offline or mid-deploy: try again next time.
      }
    };
    const id = setInterval(check, CHECK_MS);
    return () => clearInterval(id);
  }, []);
}
