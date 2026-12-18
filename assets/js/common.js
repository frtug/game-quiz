import { isCloud, getUser, onUserChange, signIn, signUp, signOut } from "./store.js";

export function escapeHtml(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
  );
}

export function toast(message, kind = "info") {
  let host = document.querySelector(".toasts");
  if (!host) {
    host = document.createElement("div");
    host.className = "toasts";
    host.setAttribute("role", "status");
    document.body.append(host);
  }
  const el = document.createElement("div");
  el.className = `toast toast-${kind}`;
  el.textContent = message;
  host.append(el);
  setTimeout(() => el.remove(), 3500);
}

// ---------- Account state shared by every page ----------
let currentUser = null;
let authReady = null;
const listeners = new Set();

function initAuth() {
  authReady ??= (async () => {
    currentUser = await getUser();
    listeners.forEach((fn) => fn(currentUser));
    await onUserChange((user) => {
      currentUser = user;
      listeners.forEach((fn) => fn(user));
    });
    return currentUser;
  })();
  return authReady;
}

export function onAccountChange(fn) {
  listeners.add(fn);
  initAuth().then(() => fn(currentUser));
  return () => listeners.delete(fn);
}

export function getCurrentUser() {
  return currentUser;
}

// ---------- Auth dialog ----------
function ensureAuthDialog() {
  if (document.getElementById("authDialog")) return;
  const dialog = document.createElement("dialog");
  dialog.id = "authDialog";
  dialog.className = "dialog";
  dialog.innerHTML = `
    <form class="dialog-body" id="authForm" novalidate>
      <header class="dialog-head">
        <h2>Sign in</h2>
        <p class="muted small">Same account as Realm Explorer (shared Supabase project).</p>
      </header>
      <label class="field"><span>Email</span>
        <input name="email" type="email" required autocomplete="email"></label>
      <label class="field"><span>Password</span>
        <input name="password" type="password" required minlength="6" autocomplete="current-password"></label>
      <p class="form-error" id="authError" hidden></p>
      <footer class="dialog-foot">
        <button type="button" class="btn btn-ghost" id="authCancel">Cancel</button>
        <button type="submit" name="mode" value="signup" class="btn">Create account</button>
        <button type="submit" name="mode" value="signin" class="btn btn-primary">Sign in</button>
      </footer>
    </form>`;
  document.body.append(dialog);

  const form = dialog.querySelector("#authForm");
  const error = dialog.querySelector("#authError");
  dialog.querySelector("#authCancel").addEventListener("click", () => dialog.close());

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const { email, password } = Object.fromEntries(new FormData(form));
    const mode = e.submitter?.value ?? "signin";
    error.hidden = true;
    try {
      if (mode === "signup") {
        const hasSession = await signUp(email.trim(), password);
        dialog.close();
        toast(hasSession ? "Account created. You're signed in." : "Check your inbox to confirm your email.", "success");
      } else {
        await signIn(email.trim(), password);
        dialog.close();
        toast("Signed in", "success");
      }
      form.reset();
    } catch (err) {
      error.textContent = err.message || "Something went wrong. Try again.";
      error.hidden = false;
    }
  });
}

export function openAuthDialog() {
  if (!isCloud) {
    toast("Demo mode: Supabase is not configured, so data stays in this browser.", "info");
    return;
  }
  ensureAuthDialog();
  document.getElementById("authDialog").showModal();
}

// Wires the top-right account button on any page.
export function setupAccount(button) {
  ensureAuthDialog();
  onAccountChange((user) => {
    if (!isCloud) {
      button.textContent = "Demo mode";
      button.title = "Supabase not configured";
    } else if (user) {
      button.textContent = user.email;
      button.title = "Sign out";
    } else {
      button.textContent = "Sign in";
      button.title = "";
    }
  });
  button.addEventListener("click", async () => {
    if (!isCloud) return openAuthDialog();
    if (getCurrentUser()) {
      if (confirm("Sign out of Game Quiz?")) {
        await signOut();
        toast("Signed out");
      }
      return;
    }
    openAuthDialog();
  });
}
