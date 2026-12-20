"use client";

import { useEffect, useState, type FormEvent } from "react";
import { changeEmail, changePassword, isCloud, providerLabel, sharedLogin, signOutEverywhere, updateDisplayName } from "@/lib/store";
import { useAuth, useToast } from "./providers";
import { useConfirm } from "./popup";
import { EmptyState } from "./empty-state";

// Account settings: profile, email, password and sign out.
export function AccountView() {
  const { ask, dialog: confirmDialog } = useConfirm();
  const { user, ready, openAuth, signOut } = useAuth();
  const toast = useToast();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    setName(user?.name ?? "");
  }, [user?.name]);

  if (!isCloud) {
    return <EmptyState icon="👤" title="Accounts are not set up here" body="Accounts need Supabase configured. Playing works without one." />;
  }
  if (ready && !user) {
    return (
      <Panel title="Account">
        <p className="muted">Sign in to manage your profile, email and password.</p>
        <button className="btn btn-primary" type="button" onClick={openAuth}>Sign in</button>
      </Panel>
    );
  }
  if (!user) {
    return <Panel title="Account"><p className="muted">Loading…</p></Panel>;
  }

  const isEmail = (user.provider ?? "email") === "email";

  async function run(key: string, task: () => Promise<void>, ok: string) {
    setBusy(key);
    try {
      await task();
      toast(ok, "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Something went wrong", "error");
    } finally {
      setBusy(null);
    }
  }

  function saveName(e: FormEvent) {
    e.preventDefault();
    run("name", () => updateDisplayName(name), "Name saved");
  }

  function saveEmail(e: FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    run("email", () => changeEmail(email), "Check your inbox to confirm the new email");
    setEmail("");
  }

  function savePassword(e: FormEvent) {
    e.preventDefault();
    if (password.length < 8) return toast("Use at least 8 characters", "warn");
    if (password !== passwordConfirm) return toast("The two passwords do not match", "warn");
    run("password", () => changePassword(password), "Password changed");
    setPassword("");
    setPasswordConfirm("");
  }

  return (
    <div className="account">
      <Panel title="Profile">
        <form className="account-form" onSubmit={saveName}>
          <label className="field">
            <span>Display name</span>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="How you appear to viewers" />
          </label>
          <div className="account-row">
            <button className="btn btn-primary btn-sm" type="submit" disabled={busy === "name"}>Save name</button>
          </div>
        </form>
      </Panel>

      <Panel title="Email">
        <p className="small">
          Current: <strong>{user.email}</strong>
        </p>
        <form className="account-form" onSubmit={saveEmail}>
          <label className="field">
            <span>New email</span>
            <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" />
          </label>
          <div className="account-row">
            <button className="btn btn-sm" type="submit" disabled={busy === "email" || !email.trim()}>Change email</button>
          </div>
        </form>
      </Panel>

      <Panel title="Password">
        {isEmail ? (
          <form className="account-form" onSubmit={savePassword}>
            <label className="field">
              <span>New password</span>
              <input className="input" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>
            <label className="field">
              <span>Confirm password</span>
              <input className="input" type="password" autoComplete="new-password" value={passwordConfirm} onChange={(e) => setPasswordConfirm(e.target.value)} />
            </label>
            <div className="account-row">
              <button className="btn btn-sm" type="submit" disabled={busy === "password"}>Change password</button>
            </div>
          </form>
        ) : (
          <p className="muted small">You signed in with {providerLabel(user.provider)}, so your password is managed by {providerLabel(user.provider)}.</p>
        )}
      </Panel>

      <Panel title="Sign-in and sessions">
        <dl className="account-facts">
          <div><dt>Sign-in method</dt><dd>{isEmail ? "Email and password" : providerLabel(user.provider)}</dd></div>
          <div><dt>Shared login</dt><dd>{sharedLogin ? "On: one sign-in works across the Realm and QuizCast sites" : "Off: this site keeps its own sign-in"}</dd></div>
        </dl>
        <div className="account-row">
          <button className="btn btn-sm" type="button" onClick={() => signOut()}>Sign out on this device</button>
          <button
            className="btn btn-sm btn-danger"
            type="button"
            disabled={busy === "all"}
            onClick={() => {
              void (async () => {
                if (!(await ask("Sign out on every device? You will need to sign in again everywhere."))) return;
                run("all", () => signOutEverywhere(), "Signed out everywhere");
              })();
            }}
          >
            Sign out everywhere
          </button>
        </div>
      </Panel>
      {confirmDialog}
    </div>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="panel account-panel">
      <h2>{title}</h2>
      {children}
    </section>
  );
}
