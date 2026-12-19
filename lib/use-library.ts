"use client";

import { useEffect, useState } from "react";
import { loadLibrary, type LibraryItem } from "./library";

// Loads the official picture library once per page (cached by lib/library.ts).
export function useLibrary(): LibraryItem[] {
  const [items, setItems] = useState<LibraryItem[]>([]);
  useEffect(() => {
    loadLibrary().then(setItems).catch(() => setItems([]));
  }, []);
  return items;
}

function norm(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

// Picture for a quiz answer: an exact name match, or a unique loose match for longer names.
export function findArt(items: LibraryItem[], name: string): string {
  const n = norm(name);
  if (!n) return "";
  const exact = items.find((i) => norm(i.name) === n);
  if (exact) return exact.image;
  if (n.length >= 6) {
    const loose = items.filter((i) => {
      const x = norm(i.name);
      return x.startsWith(n) || x.endsWith(n);
    });
    if (loose.length === 1) return loose[0].image;
  }
  return "";
}

// One representative picture per mode id, e.g. a Killer portrait for "killers".
export function modeArt(items: LibraryItem[], modeId: string): string {
  return items.find((i) => i.mode === modeId)?.image ?? "";
}
