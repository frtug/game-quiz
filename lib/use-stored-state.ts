"use client";

import { useCallback, useEffect, useState } from "react";

// useState backed by localStorage. Starts with `initial` on the server and
// loads the saved value after mount, so server and client markup match.
export function useStoredState<T extends object>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) setValue({ ...initial, ...JSON.parse(raw) });
    } catch {
      /* ignore corrupt values */
    }
    setLoaded(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once per key
  }, [key]);

  useEffect(() => {
    if (loaded) localStorage.setItem(key, JSON.stringify(value));
  }, [key, value, loaded]);

  const update = useCallback((next: T) => setValue(next), []);
  return [value, update] as const;
}
