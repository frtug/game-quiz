import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Values come from .env.local / .env (NEXT_PUBLIC_* are inlined at build time).
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
// Single sign-on: when set (for example ".cabon.in"), the login is kept in cookies on that parent
// domain, so every app on it that uses the same Supabase project and cookie setting sees one login.
const cookieDomain = process.env.NEXT_PUBLIC_AUTH_COOKIE_DOMAIN ?? "";

export const isCloud = Boolean(url && anonKey);
export const sharedLogin = Boolean(cookieDomain);

// Cookies hold about 4 KB each, and a Supabase session is bigger, so values are split into pieces.
const PIECE = 3000; // URL-encoded characters per cookie
const MAX_AGE = 60 * 60 * 24 * 400; // about 400 days; Supabase refreshes the token itself

// Splits by whole characters: cutting an emoji in half makes encodeURIComponent throw.
function encodePieces(value: string): string[] {
  const pieces: string[] = [];
  let piece = "";
  for (const char of Array.from(value)) {
    const encoded = encodeURIComponent(char);
    if (piece.length + encoded.length > PIECE) {
      pieces.push(piece);
      piece = "";
    }
    piece += encoded;
  }
  pieces.push(piece);
  return pieces;
}

function readCookies(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of document.cookie.split(";")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}

function writeCookie(name: string, value: string, maxAge: number) {
  const secure = location.protocol === "https:" ? "; Secure" : "";
  const domain = cookieDomain ? `; Domain=${cookieDomain}` : "";
  document.cookie = `${name}=${value}; Path=/${domain}; Max-Age=${maxAge}; SameSite=Lax${secure}`;
}

// Storage for supabase-js that keeps the session in shared cookies instead of localStorage.
const cookieStorage = {
  getItem(key: string): string | null {
    if (typeof document === "undefined") return null;
    const all = readCookies();
    if (all[key] !== undefined) return decodeURIComponent(all[key]);
    const pieces: string[] = [];
    for (let i = 0; all[`${key}.${i}`] !== undefined; i++) pieces.push(decodeURIComponent(all[`${key}.${i}`]));
    return pieces.length ? pieces.join("") : null;
  },
  setItem(key: string, value: string) {
    if (typeof document === "undefined") return;
    const pieces = encodePieces(value);
    this.removeItem(key);
    pieces.forEach((piece, n) => writeCookie(pieces.length === 1 ? key : `${key}.${n}`, piece, MAX_AGE));
  },
  removeItem(key: string) {
    if (typeof document === "undefined") return;
    for (const name of Object.keys(readCookies())) {
      if (name === key || name.startsWith(`${key}.`)) writeCookie(name, "", 0);
    }
  },
};

let client: SupabaseClient | null = null;
export function getSupabase(): SupabaseClient | null {
  if (!isCloud) return null;
  client ??= createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      ...(sharedLogin ? { storage: cookieStorage, flowType: "pkce" as const } : {}),
    },
  });
  return client;
}
