import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

export const isCloud = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
const LOCAL_KEY = "gamequiz:questions";
const TABLE = "quiz_questions";

// Supabase client is loaded lazily so demo mode needs no network access.
let clientPromise = null;
function getClient() {
  if (!isCloud) return null;
  clientPromise ??= import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm").then(({ createClient }) =>
    createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true } })
  );
  return clientPromise;
}

// ---------- Auth ----------
export async function getUser() {
  const sb = await getClient();
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  return data.session?.user ?? null;
}

export async function onUserChange(cb) {
  const sb = await getClient();
  if (!sb) return;
  sb.auth.onAuthStateChange((_event, session) => cb(session?.user ?? null));
}

export async function signIn(email, password) {
  const sb = await getClient();
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw error;
}

export async function signUp(email, password) {
  const sb = await getClient();
  const { data, error } = await sb.auth.signUp({ email, password });
  if (error) throw error;
  return data.session !== null; // false => email confirmation required
}

export async function signOut() {
  const sb = await getClient();
  await sb?.auth.signOut();
}

// ---------- Questions ----------
// App shape: { id, game, type, answer, description, imageUrl, hints[], difficulty }
const fromRow = (r) => ({
  id: r.id,
  game: r.game,
  type: r.type,
  answer: r.answer,
  description: r.description ?? "",
  imageUrl: r.image_url ?? "",
  hints: Array.isArray(r.hints) ? r.hints : [],
  difficulty: r.difficulty ?? "medium",
});

const toRow = (q) => ({
  id: q.id,
  game: q.game,
  type: q.type,
  answer: q.answer,
  description: q.description ?? "",
  image_url: q.imageUrl ?? "",
  hints: q.hints ?? [],
  difficulty: q.difficulty ?? "medium",
});

const readLocal = () => JSON.parse(localStorage.getItem(LOCAL_KEY) || "[]");
const writeLocal = (items) => localStorage.setItem(LOCAL_KEY, JSON.stringify(items));

export async function listQuestions(game) {
  const sb = await getClient();
  if (!sb) return readLocal().filter((q) => q.game === game);
  const { data, error } = await sb.from(TABLE).select("*").eq("game", game).order("created_at");
  if (error) throw error;
  return data.map(fromRow);
}

export async function saveQuestion(q) {
  const sb = await getClient();
  if (!sb) {
    const all = readLocal();
    const item = { ...q, id: q.id ?? crypto.randomUUID() };
    const i = all.findIndex((x) => x.id === item.id);
    if (i >= 0) all[i] = item;
    else all.push(item);
    writeLocal(all);
    return item;
  }
  const user = await getUser();
  if (!user) throw new Error("Please sign in to save questions.");
  const row = { ...toRow(q), owner_id: user.id };
  if (!row.id) delete row.id;
  const { data, error } = await sb.from(TABLE).upsert(row).select().single();
  if (error) throw error;
  return fromRow(data);
}

export async function deleteQuestion(id) {
  const sb = await getClient();
  if (!sb) {
    writeLocal(readLocal().filter((q) => q.id !== id));
    return;
  }
  const { error } = await sb.from(TABLE).delete().eq("id", id);
  if (error) throw error;
}
