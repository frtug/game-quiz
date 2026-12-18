import { getSupabase, isCloud } from "./supabase";
import type { Question, QuestionInput } from "./types";
import type { Difficulty } from "./config";

export { isCloud };
const LOCAL_KEY = "gamequiz:questions";
const TABLE = "quiz_questions";

// ---------- Auth ----------
export async function getUser() {
  const sb = getSupabase();
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  return data.session?.user ?? null;
}

export function onUserChange(cb: (user: { id: string; email?: string } | null) => void) {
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

export async function signOut() {
  await getSupabase()?.auth.signOut();
}

// ---------- Questions ----------
type Row = {
  id: string;
  game: string;
  type: string;
  answer: string;
  description: string | null;
  image_url: string | null;
  hints: unknown;
  difficulty: Difficulty | null;
};

const fromRow = (r: Row): Question => ({
  id: r.id,
  game: r.game,
  type: r.type,
  answer: r.answer,
  description: r.description ?? "",
  imageUrl: r.image_url ?? "",
  hints: Array.isArray(r.hints) ? (r.hints as string[]) : [],
  difficulty: r.difficulty ?? "medium",
});

const readLocal = (): Question[] => JSON.parse(localStorage.getItem(LOCAL_KEY) || "[]");
const writeLocal = (items: Question[]) => localStorage.setItem(LOCAL_KEY, JSON.stringify(items));

export async function listQuestions(game: string): Promise<Question[]> {
  const sb = getSupabase();
  if (!sb) return readLocal().filter((q) => q.game === game);
  const { data, error } = await sb.from(TABLE).select("*").eq("game", game).order("created_at");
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
