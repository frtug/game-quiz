"use client";

// Shared pagination for question lists. Pages are 0-based.
export const PAGE_SIZE = 10;
export function pageCountOf(total: number, size: number) {
  return Math.max(1, Math.ceil(total / size));
}

// Clamp a page number to the pages that exist (e.g. after a filter shrinks the list).
export function clampPage(page: number, total: number, size: number) {
  return Math.min(Math.max(0, page), pageCountOf(total, size) - 1);
}

export function pageSlice<T>(items: T[], page: number, size: number): T[] {
  const p = clampPage(page, items.length, size);
  return items.slice(p * size, p * size + size);
}

export function Pager({
  page,
  size,
  total,
  onChange,
  noun = "questions",
}: {
  page: number;
  size: number;
  total: number;
  onChange: (page: number) => void;
  noun?: string;
}) {
  const pages = pageCountOf(total, size);
  const current = clampPage(page, total, size);
  if (total === 0) return null;
  const from = current * size + 1;
  const to = Math.min(total, current * size + size);
  return (
    <nav className="pager" aria-label={`${noun} pages`}>
      <span className="muted small">Showing {from}–{to} of {total} {noun}</span>
      {pages > 1 && (
        <span className="pager-controls">
          <button className="btn btn-sm" type="button" onClick={() => onChange(current - 1)} disabled={current === 0} aria-label="Previous page">‹ Prev</button>
          <span className="small">Page {current + 1} of {pages}</span>
          <button className="btn btn-sm" type="button" onClick={() => onChange(current + 1)} disabled={current >= pages - 1} aria-label="Next page">Next ›</button>
        </span>
      )}
    </nav>
  );
}
