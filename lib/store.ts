import { getSupabase, isCloud, sharedLogin } from "./supabase";
import type { Question, QuestionInput, QuestionStatus, OverlayState, Guess } from "./types";
import type { Difficulty, QuestionKind } from "./config";
import { COINS_CORRECT, COINS_WRONG, scoreRound, type ScoredAnswer } from "./scoring";

export { isCloud, sharedLogin };
const LOCAL_KEY = "gamequiz:questions";
const TABLE = "quiz_questions";
const OVERLAY = "quiz_overlay_state";
const GUESSES = "quiz_guesses";

export type AuthUser = { id: string; email?: string; name?: string; provider?: string } | null;

// Map a Supabase user to what the app shows (name, email and how they signed in).
function toAuthUser(u: { id: string; email?: string; user_metadata?: Record<string, unknown>; app_metadata?: Record<string, unknown> } | null | undefined): AuthUser {
  if (!u) return null;
  const meta = u.user_metadata ?? {};
  const name = (meta.full_name ?? meta.name ?? meta.preferred_username) as string | undefined;
  return { id: u.id, email: u.email, name: name || undefined, provider: (u.app_metadata?.provider as string | undefined) ?? "email" };
}

// ---------- Auth (only needed for managing questions and sending to the overlay) ----------
export async function getUser(): Promise<AuthUser> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  return toAuthUser(data.session?.user);
}

// ---------- Login sources: which site a sign-up or login happened on ----------
// The sign-in action sets a marker in localStorage. Once the session exists (immediately for email,
// or after the OAuth redirect back), one row is written to auth_login_events and the marker is cleared.
// Page loads with an existing session do not write rows.
const AUTH_EVENT_KEY = "ql:auth-event";
type AuthEventKind = "signup" | "login";

function markAuthEvent(kind: AuthEventKind) {
  try {
    localStorage.setItem(AUTH_EVENT_KEY, kind);
  } catch {
    // Private mode or blocked storage: the login still works, it just is not logged.
  }
}

function clearAuthEvent() {
  try {
    localStorage.removeItem(AUTH_EVENT_KEY);
  } catch {
    // Nothing to clear if storage is blocked.
  }
}

async function recordPendingAuthEvent(user: { id: string }, createdAt?: string) {
  let kind: string | null = null;
  try {
    kind = localStorage.getItem(AUTH_EVENT_KEY);
    if (kind) localStorage.removeItem(AUTH_EVENT_KEY);
  } catch {
    return;
  }
  if (kind !== "signup" && kind !== "login") return;
  // An OAuth account created in the last two minutes counts as a sign-up, even if the marker says login.
  const fresh = createdAt ? Date.now() - new Date(createdAt).getTime() < 120_000 : false;
  const event: AuthEventKind = kind === "login" && fresh ? "signup" : kind;
  const sb = getSupabase();
  if (!sb) return;
  const { error } = await sb.from("auth_login_events").insert({
    user_id: user.id,
    event,
    app_host: window.location.host,
    app_url: `${window.location.origin}${window.location.pathname}`,
    referrer: document.referrer ? document.referrer.slice(0, 500) : null,
  });
  if (error) console.warn("Could not record the login source:", error.message);
}

export function onUserChange(cb: (user: AuthUser) => void) {
  const sb = getSupabase();
  if (!sb) return () => {};
  const { data } = sb.auth.onAuthStateChange((_e, session) => {
    if (session?.user) void recordPendingAuthEvent(session.user, session.user.created_at);
    cb(toAuthUser(session?.user));
  });
  return () => data.subscription.unsubscribe();
}

// Account settings
export async function updateDisplayName(name: string) {
  const { error } = await getSupabase()!.auth.updateUser({ data: { full_name: name.trim() } });
  if (error) throw error;
}

export async function changePassword(password: string) {
  const { error } = await getSupabase()!.auth.updateUser({ password });
  if (error) throw error;
}

// Supabase sends a confirmation link to the new address before the change takes effect.
export async function changeEmail(email: string) {
  const { error } = await getSupabase()!.auth.updateUser({ email: email.trim() });
  if (error) throw error;
}

// Signs out this device and every other device that shares the login.
export async function signOutEverywhere() {
  await getSupabase()?.auth.signOut({ scope: "global" });
}

export async function signIn(email: string, password: string) {
  markAuthEvent("login");
  const { error } = await getSupabase()!.auth.signInWithPassword({ email, password });
  if (error) {
    clearAuthEvent();
    throw error;
  }
}

export async function signUp(email: string, password: string) {
  markAuthEvent("signup");
  const { data, error } = await getSupabase()!.auth.signUp({ email, password });
  if (error) {
    clearAuthEvent();
    throw error;
  }
  return data.session !== null; // false => email confirmation required
}

// Redirects to an OAuth provider, then back to this page. Supabase picks up the session from the URL.
async function signInWithProvider(provider: "google" | "twitch", scopes?: string) {
  const sb = getSupabase();
  if (!sb) throw new Error("Supabase is not configured.");
  const redirectTo = `${window.location.origin}${window.location.pathname}`;
  markAuthEvent("login");
  const { error } = await sb.auth.signInWithOAuth({ provider, options: { redirectTo, ...(scopes ? { scopes } : {}) } });
  if (error) throw error;
}

export const signInWithGoogle = () => signInWithProvider("google");
// Twitch needs the email scope to return the account's email address.
export const signInWithTwitch = () => signInWithProvider("twitch", "user:read:email");

// Label for how the user signed in, shown in the profile and account pages.
export function providerLabel(provider?: string): string {
  if (provider === "google") return "Google";
  if (provider === "twitch") return "Twitch";
  return "Email";
}

// Signs out this browser only. Without a scope, Supabase signs out every device.
export async function signOut() {
  await getSupabase()?.auth.signOut({ scope: "local" });
}

// ---------- Questions ----------
type Row = {
  id: string;
  owner_id: string | null;
  game: string;
  mode: string | null;
  type: QuestionKind;
  answer: string;
  description: string | null;
  image_url: string | null;
  hints: unknown;
  difficulty: Difficulty | null;
  status: QuestionStatus | null;
  review_note: string | null;
};

const fromRow = (r: Row): Question => ({
  id: r.id,
  ownerId: r.owner_id ?? undefined,
  game: r.game,
  mode: r.mode ?? "perks",
  type: r.type,
  answer: r.answer,
  description: r.description ?? "",
  imageUrl: r.image_url ?? "",
  hints: Array.isArray(r.hints) ? (r.hints as string[]) : [],
  difficulty: r.difficulty ?? "medium",
  status: r.status ?? "approved",
  reviewNote: r.review_note ?? "",
});

const readLocal = (): Question[] => JSON.parse(localStorage.getItem(LOCAL_KEY) || "[]");
const writeLocal = (items: Question[]) => localStorage.setItem(LOCAL_KEY, JSON.stringify(items));

// Public question bank for a game: approved questions only (no sign-in needed to play).
export async function listQuestions(game: string): Promise<Question[]> {
  const sb = getSupabase();
  if (!sb) return readLocal().filter((q) => q.game === game);
  const { data, error } = await sb.from(TABLE).select("*").eq("game", game).eq("status", "approved").order("created_at");
  if (error) throw error;
  return (data as Row[]).map(fromRow);
}

// Questions the signed-in user created, in any status (pending, approved, rejected). Optionally one game.
export async function listMyQuestions(user: AuthUser, game?: string): Promise<Question[]> {
  const sb = getSupabase();
  if (!sb) return readLocal().filter((q) => !game || q.game === game);
  if (!user) return [];
  let query = sb.from(TABLE).select("*").eq("owner_id", user.id);
  if (game) query = query.eq("game", game);
  const { data, error } = await query.order("created_at", { ascending: false });
  if (error) throw error;
  return (data as Row[]).map(fromRow);
}

// ---------- Approval (admins and managers) ----------
export type ModeratorRole = "admin" | "manager" | null;

// The signed-in user's moderator role, or null. Roles are granted in the database, not in the app.
export async function getMyRole(user: AuthUser): Promise<ModeratorRole> {
  const sb = getSupabase();
  if (!sb || !user) return null;
  const { data, error } = await sb.from("quiz_roles").select("role").eq("user_id", user.id).maybeSingle();
  if (error) throw error;
  return (data?.role as ModeratorRole) ?? null;
}

// Every question waiting for review, across all games. Only moderators can read these.
export async function listPendingQuestions(): Promise<Question[]> {
  const sb = getSupabase();
  if (!sb) return [];
  const { data, error } = await sb.from(TABLE).select("*").eq("status", "pending").order("created_at");
  if (error) throw error;
  return (data as Row[]).map(fromRow);
}

// Approve or reject a question. The note is shown to the person who submitted it.
export async function reviewQuestion(id: string, status: "approved" | "rejected", note = "") {
  const sb = getSupabase();
  if (!sb) throw new Error("Supabase is not configured.");
  const { error } = await sb.from(TABLE).update({ status, review_note: note.trim() }).eq("id", id);
  if (error) throw error;
}

// Saves a question. In cloud mode it is sent for approval (status 'pending') unless the user is a moderator.
export async function saveQuestion(q: QuestionInput): Promise<Question> {
  const sb = getSupabase();
  if (!sb) {
    const all = readLocal();
    const item: Question = { ...q, id: q.id ?? crypto.randomUUID(), status: "approved" };
    const i = all.findIndex((x) => x.id === item.id);
    if (i >= 0) all[i] = item;
    else all.push(item);
    writeLocal(all);
    return item;
  }
  const user = await getUser();
  if (!user) throw new Error("Please sign in to save questions.");
  const row = {
    ...(q.id ? { id: q.id } : {}),
    owner_id: user.id,
    game: q.game,
    mode: q.mode,
    type: q.type,
    answer: q.answer,
    description: q.description ?? "",
    image_url: q.imageUrl ?? "",
    hints: q.hints ?? [],
    difficulty: q.difficulty ?? "medium",
  };
  const { data, error } = await sb.from(TABLE).upsert(row).select().single();
  if (error) throw error;
  return fromRow(data as Row);
}

export async function deleteQuestion(id: string) {
  const sb = getSupabase();
  if (!sb) {
    writeLocal(readLocal().filter((q) => q.id !== id));
    return;
  }
  const { error } = await sb.from(TABLE).delete().eq("id", id);
  if (error) throw error;
}

// ---------- Overlay ----------
// Writes the streamer's current quiz state; OBS overlay pages read it in real time.
export async function publishOverlay(user: AuthUser, state: OverlayState) {
  const sb = getSupabase();
  if (!sb) throw new Error("Overlays need Supabase to be configured.");
  if (!user) throw new Error("Sign in to send to the overlay.");
  const { error } = await sb
    .from(OVERLAY)
    .upsert({ owner_id: user.id, state, updated_at: new Date().toISOString() });
  if (error) throw error;
}

export async function fetchOverlay(ownerId: string): Promise<OverlayState | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data, error } = await sb.from(OVERLAY).select("state").eq("owner_id", ownerId).maybeSingle();
  if (error) throw error;
  return (data?.state as OverlayState) ?? null;
}

export function subscribeOverlay(ownerId: string, cb: (state: OverlayState | null) => void) {
  const sb = getSupabase();
  if (!sb) return () => {};
  const channel = sb
    .channel(`overlay-${ownerId}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: OVERLAY, filter: `owner_id=eq.${ownerId}` },
      (payload) => cb((payload.new as { state?: OverlayState })?.state ?? null)
    )
    .subscribe();
  return () => {
    sb.removeChannel(channel);
  };
}

// ---------- Chat guesses ----------
type GuessRow = { id: string; owner_id: string; round_id: string; name: string; guess: string; correct: boolean; coins?: number | null; provider?: string | null; viewer_id?: string | null; created_at: string };
const guessFromRow = (r: GuessRow): Guess => ({
  id: r.id,
  ownerId: r.owner_id,
  roundId: r.round_id,
  name: r.name,
  guess: r.guess,
  correct: r.correct,
  viewer: r.viewer_id ? `${r.provider}:${r.viewer_id}` : "",
  coins: r.coins ?? null,
  createdAt: r.created_at,
});

// Anyone can guess (no sign-in). Only the streamer can mark a guess correct.
export async function submitGuess(ownerId: string, roundId: string, name: string, guess: string, viewer?: { provider: string; id: string }) {
  const sb = getSupabase();
  if (!sb) throw new Error("Guessing needs Supabase to be configured.");
  const row = { owner_id: ownerId, round_id: roundId, name, guess };
  // The chat account is what lets a viewer spend coins later. The guess page has none.
  const account = viewer?.provider && viewer.id ? { provider: viewer.provider, viewer_id: viewer.id } : {};
  let { error } = await sb.from(GUESSES).insert({ ...row, ...account });
  // Databases that have not run supabase/coin-wallet.sql have no account columns.
  if (error?.code === "PGRST204") ({ error } = await sb.from(GUESSES).insert(row));
  if (error) throw error;
}

export async function listGuesses(ownerId: string, roundId: string): Promise<Guess[]> {
  const sb = getSupabase();
  if (!sb || !roundId) return [];
  const { data, error } = await sb
    .from(GUESSES)
    .select("*")
    .eq("owner_id", ownerId)
    .eq("round_id", roundId)
    .order("created_at");
  if (error) throw error;
  return (data as GuessRow[]).map(guessFromRow);
}

// Databases that have not run supabase/auric-coins.sql have no coins column. Correct answers still count there,
// but wrong ones cannot be charged.
const noCoinsColumn = (error: { message: string } | null) => !!error && /\bcoins\b/.test(error.message);

async function setResult(ids: string[], correct: boolean, coins: number) {
  const sb = getSupabase();
  if (!sb) throw new Error("Supabase is not configured.");
  // Ids go in the URL, so send them in batches.
  for (let i = 0; i < ids.length; i += 100) {
    const batch = ids.slice(i, i + 100);
    let { error } = await sb.from(GUESSES).update({ correct, coins }).in("id", batch);
    if (noCoinsColumn(error)) ({ error } = await sb.from(GUESSES).update({ correct }).in("id", batch));
    if (error) throw error;
  }
}

export async function setGuessCorrect(id: string, correct: boolean) {
  await setResult([id], correct, correct ? COINS_CORRECT : COINS_WRONG);
}

// Scores every answer to a question once it is revealed. Everyone with a correct answer is a winner.
// Answers already marked correct by hand are left alone.
export async function markRoundAnswers(ownerId: string, roundId: string, answer: string, person = false) {
  const rows = await listGuesses(ownerId, roundId);
  const result = scoreRound(rows, answer, person);
  const withCoins = (coins: number) => rows.filter((g) => !g.correct && result.get(g.id) === coins).map((g) => g.id);
  // Wrong first, as they were sent before the right one: that way a new wallet at zero ends on the full award.
  await setResult(withCoins(COINS_WRONG), false, COINS_WRONG);
  await setResult(withCoins(COINS_CORRECT), true, COINS_CORRECT);
}

// Every scored answer for this streamer, for the scoreboard and the top-3 overlay.
export async function listScoredAnswers(ownerId: string): Promise<ScoredAnswer[]> {
  const sb = getSupabase();
  if (!sb) return [];
  // The API returns at most 1000 rows per request, so page through the results.
  const out: ScoredAnswer[] = [];
  const PAGE = 1000;
  let coins = true;
  for (let from = 0; ; ) {
    const query = sb.from(GUESSES).select("*").eq("owner_id", ownerId);
    const { data, error } = await (coins ? query.or("correct.eq.true,coins.lt.0") : query.eq("correct", true))
      .order("created_at")
      .order("id")
      .range(from, from + PAGE - 1);
    if (coins && noCoinsColumn(error)) {
      coins = false;
      continue;
    }
    if (error) throw error;
    const rows = data as GuessRow[];
    for (const r of rows) out.push({ name: r.name, roundId: r.round_id, createdAt: r.created_at, coins: r.coins ?? null });
    if (rows.length < PAGE) break;
    from += PAGE;
  }
  return out;
}

// Calls `cb` whenever guesses for this streamer change.
export function subscribeGuesses(ownerId: string, cb: () => void) {
  const sb = getSupabase();
  if (!sb) return () => {};
  const channel = sb
    .channel(`guesses-${ownerId}`)
    .on("postgres_changes", { event: "*", schema: "public", table: GUESSES, filter: `owner_id=eq.${ownerId}` }, () => cb())
    .subscribe();
  return () => {
    sb.removeChannel(channel);
  };
}

// ---------- Overlay design ----------
const DESIGNS = "quiz_overlay_designs";

// The saved design for a streamer, or null if none (the overlay then uses the defaults).
export async function fetchDesign(ownerId: string): Promise<unknown | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data, error } = await sb.from(DESIGNS).select("design").eq("owner_id", ownerId).maybeSingle();
  if (error) throw error;
  return (data?.design as unknown) ?? null;
}

export async function saveDesign(user: AuthUser, design: unknown) {
  const sb = getSupabase();
  if (!sb) throw new Error("Saving the design needs Supabase to be configured.");
  if (!user) throw new Error("Sign in to save your overlay design.");
  const { error } = await sb
    .from(DESIGNS)
    .upsert({ owner_id: user.id, design, updated_at: new Date().toISOString() });
  if (error) throw error;
}

// Calls `cb` with the new design whenever the streamer saves it.
export function subscribeDesign(ownerId: string, cb: (design: unknown) => void) {
  const sb = getSupabase();
  if (!sb) return () => {};
  const channel = sb
    .channel(`design-${ownerId}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: DESIGNS, filter: `owner_id=eq.${ownerId}` },
      (payload) => cb((payload.new as { design?: unknown })?.design ?? null)
    )
    .subscribe();
  return () => {
    sb.removeChannel(channel);
  };
}

// The streamer's StreamElements overlay tokens, one per platform account, kept one per line in the same column.
// Only the signed-in owner can read or change them (row-level security).
export const CHAT_ACCOUNTS_CHANGED = "quizcast:chat-accounts"; // window event, so an open page picks up new accounts
const CHAT_CONNECTIONS = "streamelements_connections";

export async function fetchChatTokens(ownerId: string): Promise<string[]> {
  const sb = getSupabase();
  if (!sb || !ownerId) return [];
  const { data, error } = await sb.from(CHAT_CONNECTIONS).select("overlay_token").eq("owner_id", ownerId).maybeSingle();
  if (error) throw error;
  return String(data?.overlay_token ?? "").split(/\s+/).filter(Boolean);
}

export async function saveChatTokens(ownerId: string, tokens: string[]) {
  const sb = getSupabase();
  if (!sb) throw new Error("Supabase is not configured.");
  if (tokens.length === 0) return removeChatTokens(ownerId);
  const { error } = await sb
    .from(CHAT_CONNECTIONS)
    .upsert({ owner_id: ownerId, overlay_token: tokens.join("\n"), updated_at: new Date().toISOString() });
  if (error) throw error;
  window.dispatchEvent(new Event(CHAT_ACCOUNTS_CHANGED));
}

async function removeChatTokens(ownerId: string) {
  const sb = getSupabase();
  if (!sb) throw new Error("Supabase is not configured.");
  const { error } = await sb.from(CHAT_CONNECTIONS).delete().eq("owner_id", ownerId);
  if (error) throw error;
  window.dispatchEvent(new Event(CHAT_ACCOUNTS_CHANGED));
}
