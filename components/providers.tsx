"use client";

import { useConfirm } from "./popup";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { getUser, isCloud, onUserChange, signIn, signInWithGoogle, signInWithTwitch, signOut as doSignOut, signUp, type AuthUser } from "@/lib/store";

// ---------- Toasts ----------
type ToastKind = "info" | "success" | "warn" | "error";
type ToastItem = { id: number; message: string; kind: ToastKind };

type ToastCtx = { toast: (message: string, kind?: ToastKind) => void };
const ToastContext = createContext<ToastCtx>({ toast: () => {} });
export const useToast = () => useContext(ToastContext).toast;

// ---------- Auth ----------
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
  const { ask, dialog: confirmDialog } = useConfirm();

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
    if (!(await ask("Sign out of QuizCast on this device?"))) return;
    await doSignOut();
    toast("Signed out");
  }, [toast, ask]);

  const auth = useMemo(() => ({ user, ready, openAuth, signOut }), [user, ready, openAuth, signOut]);
  const tctx = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={tctx}>
      <AuthContext.Provider value={auth}>
        {children}
        <AuthDialog open={authOpen} onClose={() => setAuthOpen(false)} onDone={(m) => toast(m, "success")} />
        {confirmDialog}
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

  async function google() {
    setError("");
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Google sign-in failed.");
    }
  }

  async function twitch() {
    setError("");
    try {
      await signInWithTwitch();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Twitch sign-in failed.");
    }
  }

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
          <p className="small realm-link">
            Same account works on{" "}
            <a href="https://dbd.cabon.in" target="_blank" rel="noopener noreferrer">Realm Explorer ↗</a>
          </p>
        </header>
        <div className="oauth-stack">
          <button type="button" className="btn btn-google btn-block" onClick={google}>
            <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 36 26.7 37 24 37c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.5z"/></svg>
            Continue with Google
          </button>
          <button type="button" className="btn btn-twitch btn-block" onClick={twitch}>
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M4 2 2 6v14h5v3h3l3-3h4l6-6V2H4zm16 11-3 3h-5l-3 3v-3H5V4h15v9zM9 7h2v5H9V7zm5 0h2v5h-2V7z"/></svg>
            Continue with Twitch
          </button>
        </div>
        <div className="divider"><span>or with email</span></div>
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
