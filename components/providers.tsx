"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { getUser, isCloud, onUserChange, signIn, signOut as doSignOut, signUp } from "@/lib/store";

// ---------- Toasts ----------
type ToastKind = "info" | "success" | "warn" | "error";
type ToastItem = { id: number; message: string; kind: ToastKind };

type ToastCtx = { toast: (message: string, kind?: ToastKind) => void };
const ToastContext = createContext<ToastCtx>({ toast: () => {} });
export const useToast = () => useContext(ToastContext).toast;

// ---------- Auth ----------
type AuthUser = { id: string; email?: string } | null;
type AuthCtx = {
  user: AuthUser;
  ready: boolean;
  openAuth: () => void;
  signOut: () => Promise<void>;
};
const AuthContext = createContext<AuthCtx>({ user: null, ready: false, openAuth: () => {}, signOut: async () => {} });
export const useAuth = () => useContext(AuthContext);

export function Providers({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(0);

  const toast = useCallback((message: string, kind: ToastKind = "info") => {
    const id = ++nextId.current;
    setToasts((t) => [...t, { id, message, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500);
  }, []);

  const [user, setUser] = useState<AuthUser>(null);
  const [ready, setReady] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);

  useEffect(() => {
    let active = true;
    getUser().then((u) => {
      if (!active) return;
      setUser(u);
      setReady(true);
    });
    const unsubscribe = onUserChange((u) => setUser(u));
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const openAuth = useCallback(() => {
    if (!isCloud) toast("Demo mode: Supabase is not configured, so data stays in this browser.");
    else setAuthOpen(true);
  }, [toast]);

  const signOut = useCallback(async () => {
    if (!confirm("Sign out of Game Quiz?")) return;
    await doSignOut();
    toast("Signed out");
  }, [toast]);

  const auth = useMemo(() => ({ user, ready, openAuth, signOut }), [user, ready, openAuth, signOut]);
  const tctx = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={tctx}>
      <AuthContext.Provider value={auth}>
        {children}
        <AuthDialog open={authOpen} onClose={() => setAuthOpen(false)} onDone={(m) => toast(m, "success")} />
        <div className="toasts" role="status">
          {toasts.map((t) => (
            <div key={t.id} className={`toast toast-${t.kind}`}>
              {t.message}
            </div>
          ))}
        </div>
      </AuthContext.Provider>
    </ToastContext.Provider>
  );
}

function AuthDialog({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: (m: string) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const mode = submitter?.value ?? "signin";
    const fd = new FormData(form);
    const email = String(fd.get("email") ?? "").trim();
    const password = String(fd.get("password") ?? "");
    setError("");
    setBusy(true);
    try {
      if (mode === "signup") {
        const hasSession = await signUp(email, password);
        onClose();
        onDone(hasSession ? "Account created. You're signed in." : "Check your inbox to confirm your email.");
      } else {
        await signIn(email, password);
        onClose();
        onDone("Signed in");
      }
      form.reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog ref={ref} className="dialog" onClose={onClose}>
      <form className="dialog-body" onSubmit={submit} noValidate>
        <header className="dialog-head">
          <h2>Sign in</h2>
          <p className="muted small">Same account as Realm Explorer (shared Supabase project).</p>
        </header>
        <label className="field">
          <span>Email</span>
          <input name="email" type="email" required autoComplete="email" className="input" />
        </label>
        <label className="field">
          <span>Password</span>
          <input name="password" type="password" required minLength={6} autoComplete="current-password" className="input" />
        </label>
        {error && <p className="form-error">{error}</p>}
        <footer className="dialog-foot">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" name="mode" value="signup" className="btn" disabled={busy}>Create account</button>
          <button type="submit" name="mode" value="signin" className="btn btn-primary" disabled={busy}>Sign in</button>
        </footer>
      </form>
    </dialog>
  );
}
