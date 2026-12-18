"use client";

// Picture library: a JSON manifest of { name, mode, image } entries. Default is
// public/dbd-library.json (URLs from the official Dead by Daylight site). Example manifest:
//   [{ "name": "Dead Hard", "mode": "perks", "image": "perks/dead-hard.png" }]
// `image` may be a full URL or a path relative to NEXT_PUBLIC_ASSET_BASE_URL.
export type LibraryItem = { name: string; mode: string; image: string };

const BASE = process.env.NEXT_PUBLIC_ASSET_BASE_URL ?? "";
// Defaults to the official Dead by Daylight picture list in /public. Set the env var to use S3 instead.
const MANIFEST = process.env.NEXT_PUBLIC_ASSET_MANIFEST_URL || "/dbd-library.json";

export const libraryEnabled = Boolean(MANIFEST);

export function resolveAsset(path: string): string {
  if (!path || /^https?:\/\//i.test(path)) return path;
  return `${BASE.replace(/\/$/, "")}/${path.replace(/^\//, "")}`;
}

let cache: Promise<LibraryItem[]> | null = null;
export function loadLibrary(): Promise<LibraryItem[]> {
  if (!MANIFEST) return Promise.resolve([]);
  cache ??= fetch(MANIFEST)
    .then((r) => {
      if (!r.ok) throw new Error(`Library manifest returned ${r.status}`);
      return r.json();
    })
    .then((raw: unknown) => {
      const data = (Array.isArray(raw) ? raw : (raw as { entries?: LibraryItem[] })?.entries ?? []) as LibraryItem[];
      return data
        .filter((x) => x && x.name && x.mode && x.image)
        .map((x) => ({ ...x, image: resolveAsset(x.image) }));
    })
    .catch((err) => {
      cache = null;
      throw err;
    });
  return cache;
}
