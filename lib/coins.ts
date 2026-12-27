// Coin wallets: each viewer account's spendable Auric coins in one streamer's channel, and what they can buy.
// The database moves the coins (supabase/coin-wallet.sql); this file only asks it to.
import type { ChatMessage } from "./chat";
import { allowedTypos, editDistance, formatCoins, normalizeAnswer } from "./scoring";
import { getSupabase } from "./supabase";

export type CoinItem = { id: string; name: string; image_url: string; price: number; stock: number | null; active: boolean; kind: "item" | "badge"; emoji: string };
export type CoinWallet = { provider: string; viewer_id: string; name: string; balance: number };
// What a viewer wears next to their name, keyed by chat account ("twitch:123").
export type Badge = { name: string; emoji: string; image: string };
export type Badges = Map<string, Badge>;
export type Redemption = { id: string; kind?: "item" | "badge"; provider: string; name: string; item_name: string; price: number; status: "pending" | "delivered" | "refunded"; created_at: string };
export type CoinNotice = { id: string; name: string; text: string; detail: string; image: string; emoji?: string; ok: boolean };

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
  // Databases that have not run supabase/coin-badges.sql have no kind or emoji.
  return (data as CoinItem[]).map((i) => ({ ...i, kind: i.kind ?? "item", emoji: i.emoji ?? "" }));
}

export async function listBadges(ownerId: string): Promise<Badges> {
  const { data, error } = await db().from("coin_badges").select("provider, viewer_id, item:coin_items(name, emoji, image_url, kind)").eq("owner_id", ownerId);
  if (error) throw error;
  type Row = { provider: string; viewer_id: string; item: { name: string; emoji: string; image_url: string; kind: string } | null };
  const badges: Badges = new Map();
  for (const r of data as unknown as Row[]) {
    if (r.item?.kind === "badge") badges.set(`${r.provider}:${r.viewer_id}`, { name: r.item.name, emoji: r.item.emoji, image: r.item.image_url });
  }
  return badges;
}

export async function saveItem(item: Omit<CoinItem, "id"> & { id?: string }) {
  const { id, ...fields } = item;
  const write = (row: object) => (id ? db().from("coin_items").update(row).eq("id", id) : db().from("coin_items").insert(row));
  let { error } = await write(fields);
  if (error?.code === "PGRST204") {
    if (fields.kind === "badge") throw new Error("Badges need one more setup step: run supabase/coin-badges.sql in the Supabase SQL Editor.");
    const { kind: _kind, emoji: _emoji, ...basic } = fields;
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
export const subscribeBadges = (ownerId: string, cb: () => void) => subscribe("coin_badges", ownerId, cb);
export const subscribeNotices = (ownerId: string, cb: (notice: CoinNotice) => void) =>
  subscribe("coin_notices", ownerId, (row) => row.notice && cb(row.notice as CoinNotice));

// ---------- Chat commands ----------
export type CoinCommand = { kind: "coins" } | { kind: "redeem" | "equip"; item: string };

// "!coins", "!redeem <item>" or "!equip <badge>". Anything else returns null.
export function coinCommand(text: string): CoinCommand | null {
  const t = text.trim();
  if (/^!coins\b/i.test(t)) return { kind: "coins" };
  const match = t.match(/^!(redeem|equip)\s+(.+)$/i);
  return match ? { kind: match[1].toLowerCase() as "redeem" | "equip", item: match[2].slice(0, 80) } : null;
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

// Runs a viewer's command and shows the reply on the overlay. Needs the streamer to be signed in.
export async function runCoinCommand(ownerId: string, msg: ChatMessage, command: CoinCommand) {
  if (!msg.viewerId || !msg.provider) return;
  const reply = await answerCommand(ownerId, msg, command);
  if (!reply) return;
  const notice: CoinNotice = { id: crypto.randomUUID(), name: msg.name.slice(0, 24), detail: "", image: "", ...reply };
  const { error } = await db().from("coin_notices").upsert({ owner_id: ownerId, notice, updated_at: new Date().toISOString() });
  if (error) throw error;
}

async function answerCommand(ownerId: string, msg: ChatMessage, command: CoinCommand): Promise<(Partial<CoinNotice> & { text: string; ok: boolean }) | null> {
  if (command.kind === "coins") {
    const { data, error } = await db().from("coin_wallets").select("balance").eq("owner_id", ownerId).eq("provider", msg.provider).eq("viewer_id", msg.viewerId).maybeSingle();
    if (error) throw error;
    return { text: `has ${formatCoins(data?.balance ?? 0)} Auric coins`, ok: true };
  }
  if (command.kind === "equip") return equip(ownerId, msg, command.item);
  const item = findItem(await listItems(ownerId, true), command.item);
  if (!item) return { text: "asked for an item that is not in the shop", ok: false };
  const { data, error } = await db().rpc("redeem_coin_item", {
    p_provider: msg.provider,
    p_viewer_id: msg.viewerId,
    p_name: msg.name.slice(0, 24),
    p_item_id: item.id,
    p_message_id: msg.id || crypto.randomUUID(),
  });
  if (error) throw error;
  const result = data as { status: string; balance: number; price: number };
  if (result.status === "ok") {
    const detail = `${formatCoins(result.balance)} Auric coins left`;
    return { text: `${item.kind === "badge" ? "is now wearing" : "redeemed"} ${item.name}`, detail, image: item.image_url, emoji: item.emoji, ok: true };
  }
  if (result.status === "owned") return { text: `already owns ${item.name}`, detail: `Type !equip ${item.name} to wear it`, ok: false };
  if (result.status === "short") return { text: `needs ${formatCoins(result.price - result.balance)} more Auric coins for ${item.name}`, ok: false };
  if (result.status === "sold_out") return { text: `is too late: ${item.name} is sold out`, ok: false };
  if (result.status === "gone") return { text: "asked for an item that is not in the shop", ok: false };
  return null; // The same chat message was already handled, by another open quiz page for example.
}

// "!equip golden badge" wears an owned badge, hidden ones included. "!equip none" takes it off.
async function equip(ownerId: string, msg: ChatMessage, typed: string): Promise<(Partial<CoinNotice> & { text: string; ok: boolean }) | null> {
  const off = /^(none|off)$/i.test(typed.trim());
  const item = off ? null : findItem((await listItems(ownerId)).filter((i) => i.kind === "badge"), typed);
  if (!off && !item) return { text: "asked for a badge that does not exist", ok: false };
  const { data, error } = await db().rpc("equip_coin_badge", { p_provider: msg.provider, p_viewer_id: msg.viewerId, p_item_id: item?.id ?? null });
  if (error) throw error;
  if (!item) return { text: "took their badge off", ok: true };
  if ((data as { status: string }).status !== "ok") return { text: `does not own ${item.name} yet`, detail: item.active ? `${formatCoins(item.price)} Auric coins` : "", ok: false };
  return { text: `is now wearing ${item.name}`, image: item.image_url, emoji: item.emoji, ok: true };
}
