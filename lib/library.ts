"use client";

// Optional picture library: a JSON manifest in your S3 bucket, e.g.
//   [{ "name": "Dead Hard", "mode": "perks", "image": "perks/dead-hard.png" }]
// `image` may be a full URL or a path relative to NEXT_PUBLIC_ASSET_BASE_URL.
export type LibraryItem = { name: string; mode: string; image: string };

const BASE = process.env.NEXT_PUBLIC_ASSET_BASE_URL ?? "";
const MANIFEST = process.env.NEXT_PUBLIC_ASSET_MANIFEST_URL ?? "";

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
    .then((data: LibraryItem[]) =>
      data
        .filter((x) => x && x.name && x.mode && x.image)
        .map((x) => ({ ...x, image: resolveAsset(x.image) }))
    )
    .catch((err) => {
      cache = null;
      throw err;
    });
  return cache;
}
