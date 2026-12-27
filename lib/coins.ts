// Coin wallets: each viewer account's spendable Auric coins in one streamer's channel, and what they can buy.
// The database moves the coins (supabase/coin-wallet.sql); this file only asks it to.
import type { ChatMessage } from "./chat";
import { effectByName, type ScreenEffect } from "./effects";
import { allowedTypos, editDistance, formatCoins, leaderboard, normalizeAnswer, type ScoreRow } from "./scoring";
import { listScoredAnswers } from "./store";
import { getSupabase } from "./supabase";

export type CoinItem = { id: string; name: string; image_url: string; price: number; stock: number | null; active: boolean; kind: "item" | "badge"; emoji: string; effect: string }; // effect: id from lib/effects.ts, or ""
export type CoinWallet = { provider: string; viewer_id: string; name: string; balance: number };
// The badge each viewer has reached, keyed by the name shown on the scoreboard.
export type Badge = { name: string; emoji: string; image: string };
export type Badges = Map<string, Badge>;
export type Redemption = { id: string; kind?: "item" | "badge"; provider: string; name: string; item_name: string; price: number; status: "pending" | "delivered" | "refunded"; created_at: string };
export type CoinNotice = { id: string; name: string; text: string; detail: string; image: string; ok: boolean; emoji?: string; badge?: boolean; effect?: string; item?: string }; // item: what was redeemed, with its emoji // badge: celebrate, with text as the badge name

const db = () => {
  const sb = getSupabase();
  if (!sb) throw new Error("Coins need Supabase to be configured.");
  return sb;
};

// True when the database has not run supabase/coin-wallet.sql yet.
export const walletMissing = (err: unknown) => ["PGRST205", "PGRST202", "42P01", "42883"].includes(String((err as { code?: string } | null)?.code));

// ---------- Streamer's rewards page ----------
export async function listItems(ownerId: string, activeOnly = false): Promise<CoinItem[]> {
  let query = db().from("coin_items").select("*").eq("owner_id", ownerId);
  if (activeOnly) query = query.eq("active", true);
  const { data, error } = await query.order("price");
  if (error) throw error;
  // Databases that have not run coin-badges.sql or screen-effects.sql lack these columns.
  // Without them an effect is still found by its name.
  return (data as CoinItem[]).map((i) => ({ ...i, kind: i.kind ?? "item", emoji: i.emoji ?? "", effect: i.effect || (i.kind !== "badge" && effectByName(i.name)?.id) || "" }));
}

// The highest badge a viewer has reached. It goes by the most coins they ever had in total, so neither a wrong
// answer nor spending coins takes a badge away.
export function badgeFor(tiers: CoinItem[], best: number): Badge | undefined {
  const reached = tiers.filter((t) => t.kind === "badge" && t.active && t.price <= best).sort((a, b) => b.price - a.price)[0];
  return reached && { name: reached.name, emoji: reached.emoji, image: reached.image_url };
}

// Who moved up to a badge since `before` (each name's highest total then), highest badge first. Only winning coins counts:
// a badge the streamer has just added is not news for the viewers who were already past it.
export type BadgeWinner = { name: string; badge: Badge };
export function earnedBadges(tiers: CoinItem[], before: Map<string, number>, rows: ScoreRow[]): BadgeWinner[] {
  const badges = tiers.filter((t) => t.kind === "badge" && t.active).sort((a, b) => b.price - a.price);
  return badges.flatMap((b, i) => {
    const next = badges[i - 1]?.price ?? Infinity;
    return rows
      .filter((r) => r.best >= b.price && r.best < next && (before.get(r.name) ?? 0) < b.price)
      .map((r) => ({ name: r.name, badge: { name: b.name, emoji: b.emoji, image: b.image_url } }));
  });
}

// Shows the celebration on the streamer's overlay with a made-up viewer, to see how it looks.
export async function testCelebration(ownerId: string, badge: CoinItem) {
  const notice: CoinNotice = { id: crypto.randomUUID(), name: "Test viewer", text: badge.name, detail: "", image: badge.image_url, emoji: badge.emoji, ok: true, badge: true };
  await sendNotice(ownerId, notice);
}

// Plays a screen effect on the streamer's overlay without anyone paying for it.
export async function testEffect(ownerId: string, effect: ScreenEffect) {
  await sendNotice(ownerId, { id: crypto.randomUUID(), name: "Test viewer", text: `redeemed ${effect.name}`, detail: "", image: "", ok: true, effect: effect.id, item: effect.name, emoji: effect.emoji });
}

async function sendNotice(ownerId: string, notice: CoinNotice) {
  const { error } = await db().from("coin_notices").upsert({ owner_id: ownerId, notice, updated_at: new Date().toISOString() });
  if (error) throw error;
}

async function markDelivered(ownerId: string, messageId: string) {
  const { data } = await db().from("coin_redemptions").select("id").eq("owner_id", ownerId).eq("message_id", messageId).maybeSingle();
  if (data) await finishRedemption(data.id, "delivered");
}

// Scoreboard rows, highest first, and everyone's badge. `everyone` also has the people whose total is zero.
export async function loadBoard(ownerId: string): Promise<{ rows: ScoreRow[]; badges: Badges; everyone: ScoreRow[]; tiers: CoinItem[] }> {
  // Badges are optional: scores still load when the database has no items table yet.
  const [answers, tiers] = await Promise.all([listScoredAnswers(ownerId), listItems(ownerId, true).catch(() => [])]);
  const rows = leaderboard(answers);
  const badges: Badges = new Map();
  for (const r of rows) {
    const badge = badgeFor(tiers, r.best);
    if (badge) badges.set(r.name, badge);
  }
  return { rows: rows.filter((r) => r.coins > 0), badges, everyone: rows, tiers };
}

export async function saveItem(item: Omit<CoinItem, "id"> & { id?: string }) {
  const { id, ...fields } = item;
  const write = (row: object) => (id ? db().from("coin_items").update(row).eq("id", id) : db().from("coin_items").insert(row));
  let { error } = await write(fields);
  if (error?.code === "PGRST204") {
    const { effect: _effect, ...older } = fields;
    ({ error } = await write(older));
  }
  if (error?.code === "PGRST204") {
    if (fields.kind === "badge") throw new Error("Badges need one more setup step: run supabase/coin-badges.sql in the Supabase SQL Editor.");
    const { kind: _kind, emoji: _emoji, effect: _effect, ...basic } = fields;
    ({ error } = await write(basic));
  }
  if (error?.code === "23505") throw new Error("You already have an item with that name.");
  if (error) throw error;
}

export async function deleteItem(id: string) {
  const { error } = await db().from("coin_items").delete().eq("id", id);
  if (error) throw error;
}

export async function listRedemptions(ownerId: string): Promise<Redemption[]> {
  const { data, error } = await db().from("coin_redemptions").select("*").eq("owner_id", ownerId).order("created_at", { ascending: false }).limit(100);
  if (error) throw error;
  return data as Redemption[];
}

export async function finishRedemption(id: string, status: "delivered" | "refunded") {
  const { error } = await db().rpc("finish_redemption", { p_id: id, p_status: status });
  if (error) throw error;
}

export async function listWallets(ownerId: string): Promise<CoinWallet[]> {
  const { data, error } = await db().from("coin_wallets").select("provider, viewer_id, name, balance").eq("owner_id", ownerId).order("balance", { ascending: false }).limit(50);
  if (error) throw error;
  return data as CoinWallet[];
}

function subscribe(table: string, ownerId: string, cb: (row: Record<string, unknown>) => void) {
  const sb = getSupabase();
  if (!sb) return () => {};
  const channel = sb
    .channel(`${table}-${ownerId}`)
    .on("postgres_changes", { event: "*", schema: "public", table, filter: `owner_id=eq.${ownerId}` }, (p) => cb(p.new as Record<string, unknown>))
    .subscribe();
  return () => {
    sb.removeChannel(channel);
  };
}
export const subscribeRedemptions = (ownerId: string, cb: () => void) => subscribe("coin_redemptions", ownerId, cb);
export const subscribeNotices = (ownerId: string, cb: (notice: CoinNotice) => void) =>
  subscribe("coin_notices", ownerId, (row) => row.notice && cb(row.notice as CoinNotice));

// ---------- Chat commands ----------
export type CoinCommand = { kind: "coins" } | { kind: "shop" } | { kind: "redeem"; item: string };

// "!coins" or "!redeem <item>". Anything else returns null.
export function coinCommand(text: string): CoinCommand | null {
  const t = text.trim();
  if (/^!coins\b/i.test(t)) return { kind: "coins" };
  if (/^!(redeem|shop)$/i.test(t)) return { kind: "shop" };
  const match = t.match(/^!redeem\s+(.+)$/i);
  return match ? { kind: "redeem", item: match[1].slice(0, 80) } : null;
}

// The item a viewer meant: the exact name, or the only one within a small typo. Stricter than quiz answers,
// because a wrong match would spend their coins.
export function findItem<T extends { name: string }>(items: T[], typed: string): T | null {
  const want = normalizeAnswer(typed);
  if (!want) return null;
  const exact = items.find((i) => normalizeAnswer(i.name) === want);
  if (exact) return exact;
  const near = items.filter((i) => {
    const name = normalizeAnswer(i.name);
    return editDistance(want, name) <= allowedTypos(name.length);
  });
  return near.length === 1 ? near[0] : null;
}

// Runs a viewer's command, shows the reply on the overlay and returns it. Needs the streamer to be signed in.
// Returns null when another open page already handled the same message.
export async function runCoinCommand(ownerId: string, msg: ChatMessage, command: CoinCommand): Promise<string | null> {
  if (!msg.viewerId || !msg.provider) throw new Error("StreamElements did not say which account sent this message.");
  const reply = await answerCommand(ownerId, msg, command);
  if (!reply) return null;
  // Two open pages both answer !coins. The message id lets the overlay show it once.
  const notice: CoinNotice = { id: msg.id || crypto.randomUUID(), name: msg.name.slice(0, 24), detail: "", image: "", ...reply };
  await sendNotice(ownerId, notice);
  return [notice.text, notice.detail].filter(Boolean).join(" · ");
}

async function answerCommand(ownerId: string, msg: ChatMessage, command: CoinCommand): Promise<(Partial<CoinNotice> & { text: string; ok: boolean }) | null> {
  if (command.kind === "coins") {
    const { data, error } = await db().from("coin_wallets").select("balance").eq("owner_id", ownerId).eq("provider", msg.provider).eq("viewer_id", msg.viewerId).maybeSingle();
    if (error) throw error;
    return { text: `has ${formatCoins(data?.balance ?? 0)} Auric coins`, ok: true };
  }
  const items = await listItems(ownerId, true);
  const shop = items.filter((i) => i.kind === "item" && i.stock !== 0);
  const offer = shop.slice(0, 6).map((i) => `${i.name} ${formatCoins(i.price)}`).join(", ") + (shop.length > 6 ? ` and ${shop.length - 6} more` : "");
  if (command.kind === "shop") return shop.length ? { text: "can type !redeem and one of these:", detail: offer, ok: true } : { text: "looked in the shop, but it is empty", ok: false };
  const item = findItem(items, command.item);
  if (!item) return shop.length ? { text: "asked for something that is not in the shop. Try:", detail: offer, ok: false } : { text: "looked in the shop, but it is empty", ok: false };
  if (item.kind === "badge") return { text: `gets ${item.name} for free at ${formatCoins(item.price)} Auric coins won`, ok: false };
  const messageId = msg.id || crypto.randomUUID();
  const { data, error } = await db().rpc("redeem_coin_item", {
    p_provider: msg.provider,
    p_viewer_id: msg.viewerId,
    p_name: msg.name.slice(0, 24),
    p_item_id: item.id,
    p_message_id: messageId,
  });
  if (error) throw error;
  const result = data as { status: string; balance: number; price: number };
  if (result.status === "ok") {
    // An effect plays by itself, so there is nothing for the streamer to deliver.
    if (item.effect) markDelivered(ownerId, messageId).catch(() => {});
    return { text: `redeemed ${item.name}`, detail: `${formatCoins(result.balance)} Auric coins left`, image: item.image_url, effect: item.effect || undefined, item: item.name, emoji: item.emoji, ok: true };
  }
  if (result.status === "short") return { text: `needs ${formatCoins(result.price - result.balance)} more Auric coins for ${item.name}`, ok: false };
  if (result.status === "sold_out") return { text: `is too late: ${item.name} is sold out`, ok: false };
  if (result.status === "gone") return { text: "asked for an item that is not in the shop", ok: false };
  return null; // The same chat message was already handled, by another open quiz page for example.
}
