import { getSupabase, isCloud } from "./supabase";
import type { Question, QuestionInput, OverlayState, Guess } from "./types";
import type { Difficulty, QuestionKind } from "./config";

export { isCloud };
const LOCAL_KEY = "gamequiz:questions";
const TABLE = "quiz_questions";
const OVERLAY = "quiz_overlay_state";
const GUESSES = "quiz_guesses";

export type AuthUser = { id: string; email?: string } | null;

// ---------- Auth (only needed for managing questions and sending to the overlay) ----------
export async function getUser(): Promise<AuthUser> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  return data.session?.user ?? null;
}

export function onUserChange(cb: (user: AuthUser) => void) {
  const sb = getSupabase();
  if (!sb) return () => {};
  const { data } = sb.auth.onAuthStateChange((_e, session) => cb(session?.user ?? null));
  return () => data.subscription.unsubscribe();
}

export async function signIn(email: string, password: string) {
  const { error } = await getSupabase()!.auth.signInWithPassword({ email, password });
  if (error) throw error;
}

export async function signUp(email: string, password: string) {
  const { data, error } = await getSupabase()!.auth.signUp({ email, password });
  if (error) throw error;
  return data.session !== null; // false => email confirmation required
}

// Redirects to Google, then back to this page. Supabase picks up the session from the URL.
export async function signInWithGoogle() {
  const sb = getSupabase();
  if (!sb) throw new Error("Supabase is not configured.");
  const redirectTo = `${window.location.origin}${window.location.pathname}`;
  const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo } });
  if (error) throw error;
}

export async function signOut() {
  await getSupabase()?.auth.signOut();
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
});

const readLocal = (): Question[] => JSON.parse(localStorage.getItem(LOCAL_KEY) || "[]");
const writeLocal = (items: Question[]) => localStorage.setItem(LOCAL_KEY, JSON.stringify(items));

// Public question bank for a game (no sign-in needed to play).
export async function listQuestions(game: string): Promise<Question[]> {
  const sb = getSupabase();
  if (!sb) return readLocal().filter((q) => q.game === game);
  const { data, error } = await sb.from(TABLE).select("*").eq("game", game).order("created_at");
  if (error) throw error;
  return (data as Row[]).map(fromRow);
}

// Questions the signed-in user created (what they can edit).
export async function listMyQuestions(game: string, user: AuthUser): Promise<Question[]> {
  const sb = getSupabase();
  if (!sb) return readLocal().filter((q) => q.game === game);
  if (!user) return [];
  const { data, error } = await sb.from(TABLE).select("*").eq("game", game).eq("owner_id", user.id).order("created_at");
  if (error) throw error;
  return (data as Row[]).map(fromRow);
}

export async function saveQuestion(q: QuestionInput): Promise<Question> {
  const sb = getSupabase();
  if (!sb) {
    const all = readLocal();
    const item: Question = { ...q, id: q.id ?? crypto.randomUUID() };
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
type GuessRow = { id: string; owner_id: string; round_id: string; name: string; guess: string; correct: boolean; created_at: string };
const guessFromRow = (r: GuessRow): Guess => ({
  id: r.id,
  ownerId: r.owner_id,
  roundId: r.round_id,
  name: r.name,
  guess: r.guess,
  correct: r.correct,
  createdAt: r.created_at,
});

// Anyone can guess (no sign-in). Only the streamer can mark a guess correct.
export async function submitGuess(ownerId: string, roundId: string, name: string, guess: string) {
  const sb = getSupabase();
  if (!sb) throw new Error("Guessing needs Supabase to be configured.");
  const { error } = await sb.from(GUESSES).insert({ owner_id: ownerId, round_id: roundId, name, guess });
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

export async function setGuessCorrect(id: string, correct: boolean) {
  const sb = getSupabase();
  if (!sb) throw new Error("Supabase is not configured.");
  const { error } = await sb.from(GUESSES).update({ correct }).eq("id", id);
  if (error) throw error;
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
