import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Values come from .env.local / .env (NEXT_PUBLIC_* are inlined at build time).
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export const isCloud = Boolean(url && anonKey);

let client: SupabaseClient | null = null;
export function getSupabase(): SupabaseClient | null {
  if (!isCloud) return null;
  client ??= createClient(url, anonKey);
  return client;
}
