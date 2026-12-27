import { formatCoins } from "@/lib/scoring";

// The StreamElements bot calls this from a custom !coins command and posts the text in Twitch or YouTube chat.
// Always answers 200 with one short line, because the bot shows whatever comes back (first 400 bytes).
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const say = (text: string) => new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const channel = q.get("channel") ?? "";
  const platform = (q.get("platform") ?? "").toLowerCase().slice(0, 20);
  const id = (q.get("id") ?? "").slice(0, 100);
  const name = (q.get("name") ?? "").replace(/[\p{C}\s]+/gu, " ").trim().replace(/^@/, "").slice(0, 50);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key || !UUID.test(channel) || !platform || !name) return say("QuizCast: this !coins command is not set up correctly. Copy it again from the Rewards page.");

  try {
    const res = await fetch(`${url}/rest/v1/rpc/coin_balance`, {
      method: "POST",
      headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ p_owner: channel, p_provider: platform, p_viewer_id: id, p_name: name }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (res.status === 404) return say("QuizCast: one setup step is left. Run supabase/coin-chat-reply.sql in the Supabase SQL Editor.");
    if (!res.ok) throw new Error(`Supabase answered ${res.status}`);
    const balance: unknown = await res.json();
    if (typeof balance !== "number") return say(`@${name} has no Auric coins yet. Answer a question with !quiz to win some.`);
    return say(`@${name} has ${formatCoins(balance)} Auric coins`);
  } catch (err) {
    console.error("coins reply failed", err);
    return say(`@${name} your coins could not be checked right now. Try again in a minute.`);
  }
}
