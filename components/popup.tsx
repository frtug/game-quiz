"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

// A centred popup built on the native <dialog>. Used for every secondary task (import, placeholders,
// confirmations) so the page underneath never shifts.
export function Popup({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={`dialog popup${wide ? " popup-wide" : ""}`}
      onClose={onClose}
      // A click on the backdrop lands on the dialog itself, outside its content box.
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      aria-label={title}
    >
      <div className="dialog-body">
        <header className="dialog-head popup-head">
          <div>
            <h2>{title}</h2>
            {subtitle && <p className="muted small">{subtitle}</p>}
          </div>
          <button type="button" className="btn btn-ghost btn-sm popup-close" aria-label="Close" data-tip="Close (Esc)" onClick={onClose}>
            ✕
          </button>
        </header>
        {children}
        {footer && <footer className="dialog-foot">{footer}</footer>}
      </div>
    </dialog>
  );
}

// Replaces window.confirm() with a popup. Usage: `if (!(await ask("Delete?"))) return;`
// Render `dialog` somewhere in the component's JSX.
export function useConfirm() {
  const [req, setReq] = useState<{ message: string; resolve: (ok: boolean) => void } | null>(null);

  const ask = useCallback(
    (message: string) => new Promise<boolean>((resolve) => setReq({ message, resolve })),
    []
  );

  const answer = (ok: boolean) => {
    req?.resolve(ok);
    setReq(null);
  };

  const dialog = (
    <Popup
      open={req !== null}
      onClose={() => answer(false)}
      title="Please confirm"
      footer={
        <>
          <button type="button" className="btn btn-sm" onClick={() => answer(false)}>Cancel</button>
          <button type="button" className="btn btn-primary btn-sm" autoFocus onClick={() => answer(true)}>Yes, continue</button>
        </>
      }
    >
      <p>{req?.message}</p>
    </Popup>
  );

  return { ask, dialog };
}
