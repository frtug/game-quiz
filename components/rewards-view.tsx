"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  deleteItem, finishRedemption, listItems, listRedemptions, listWallets, saveItem, subscribeRedemptions, testCelebration, testEffect, walletMissing,
  type CoinItem, type CoinWallet, type Redemption,
} from "@/lib/coins";
import { EFFECTS, findEffect, type ScreenEffect } from "@/lib/effects";
import { formatCoins } from "@/lib/scoring";
import { isCloud } from "@/lib/store";
import { useCommandLog } from "./coin-commands";
import { EmptyState } from "./empty-state";
import { RealBlurSetup } from "./real-blur-setup";
import { ViewerBadge } from "./viewer-badge";
import { useAuth, useToast } from "./providers";

const BLANK = { id: "", name: "", image: "", price: "5000", stock: "", active: true, kind: "badge" as CoinItem["kind"], emoji: "🏆", effect: "" };
const EMOJIS = ["🏆", "👑", "💎", "🔥", "⭐", "💀", "🎯", "⚡", "🐐", "🧠"];
const STATUS = { pending: "Waiting", delivered: "Delivered", refunded: "Refunded" };
const message = (err: unknown, fallback: string) => (err as { message?: string } | null)?.message || fallback;

// Streamer's rewards: the items viewers can buy, what they redeemed, and who holds the most coins.
export function RewardsView({ site }: { site: string }) {
  const { user, ready, openAuth } = useAuth();
  const toast = useToast();
  const ownerId = user?.id ?? "";
  const [data, setData] = useState<{ items: CoinItem[]; redemptions: Redemption[]; wallets: CoinWallet[] } | null>(null);
  const [problem, setProblem] = useState("");
  const [form, setForm] = useState(BLANK);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!ownerId || !isCloud) return;
    try {
      const [items, redemptions, wallets] = await Promise.all([listItems(ownerId), listRedemptions(ownerId), listWallets(ownerId)]);
      setData({ items, redemptions, wallets });
      setProblem("");
    } catch (err) {
      setProblem(walletMissing(err) ? "Run supabase/coin-wallet.sql in the Supabase SQL Editor, then reload this page." : message(err, "Could not load rewards. Reload to try again."));
    }
  }, [ownerId]);

  useEffect(() => {
    load();
    return ownerId ? subscribeRedemptions(ownerId, load) : undefined;
  }, [load, ownerId]);

  // Runs one change, then reloads. Returns whether it worked.
  async function run(action: () => Promise<void>, done: string) {
    setBusy(true);
    try {
      await action();
      toast(done, "success");
      await load();
      return true;
    } catch (err) {
      toast(message(err, "That did not work. Try again."), "error");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const item = {
      id: form.id || undefined,
      name: form.name.replace(/\s+/g, " ").trim(),
      image_url: form.image.trim(),
      price: Number(form.price),
      stock: form.kind === "badge" || form.stock === "" ? null : Number(form.stock),
      active: form.active,
      kind: form.kind,
      emoji: form.kind === "badge" || form.effect ? form.emoji.trim() : "",
      effect: form.effect,
    };
    if (await run(() => saveItem(item), form.id ? "Item saved" : "Item added")) setForm(BLANK);
  }

  if (!isCloud) return <Shell><EmptyState icon="!" title="Rewards are not set up here" body="Rewards need Supabase to be configured." /></Shell>;
  if (ready && !user) {
    return (
      <Shell>
        <section className="gate">
          <h2>Sign in to set up rewards</h2>
          <p className="muted">Add collectibles your viewers can buy with the Auric coins they win.</p>
          <button className="btn btn-primary" type="button" onClick={openAuth}>Sign in</button>
        </section>
      </Shell>
    );
  }
  if (problem) return <Shell><EmptyState icon="!" title="Rewards are not ready" body={problem} /></Shell>;
  if (!data) return <Shell><p className="muted">Loading…</p></Shell>;

  const missing = EFFECTS.filter((e) => !data.items.some((i) => i.effect === e.id));

  return (
    <Shell>
      <section className="panel">
        <h2>{form.id ? "Edit item" : "Add an item"}</h2>
        <form onSubmit={submit}>
          {!form.effect && <div className="seg reward-kind" role="group" aria-label="Type of item">
            <button type="button" aria-pressed={form.kind === "badge"} className={form.kind === "badge" ? "is-on" : ""} onClick={() => setForm({ ...form, kind: "badge" })}>Badge</button>
            <button type="button" aria-pressed={form.kind === "item"} className={form.kind === "item" ? "is-on" : ""} onClick={() => setForm({ ...form, kind: "item" })}>Something you deliver</button>
          </div>}
          <p className="muted small">{form.effect ? "Plays on your question overlay when a viewer redeems it. You can change its name and price." : form.kind === "badge" ? "Viewers get it for free once they have won enough coins, and it moves up to the next badge on its own. It shows next to their name on your overlays and scoreboard, and your question overlay celebrates when they earn it, after the answer has been shown." : "For example a shoutout, or picking the next game. Its name and emoji fill your overlay when a viewer redeems it, and it waits in Redemptions until you mark it delivered."}</p>
          {form.kind === "badge" && (
            <div className="field">
              <span id="emoji-label">Emoji</span>
              <div className="reward-emojis" role="group" aria-labelledby="emoji-label">
                {EMOJIS.map((e) => <button key={e} type="button" aria-pressed={form.emoji === e} onClick={() => setForm({ ...form, emoji: e })}>{e}</button>)}
                <input className="input" value={form.emoji} maxLength={8} aria-label="Your own emoji" onChange={(e) => setForm({ ...form, emoji: e.target.value })} />
              </div>
            </div>
          )}
          <div className="form-grid">
            <label className="field"><span>Name</span><input className="input" value={form.name} maxLength={40} required placeholder="Golden badge" onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
            <label className="field"><span>{form.kind === "badge" ? "Auric coins needed" : "Price in Auric coins"}</span><input className="input" type="number" min={1} max={100000000} step={1} required value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></label>
            <label className="field"><span>{form.kind === "badge" ? "Picture link (optional, replaces the emoji)" : "Picture link (optional)"}</span><input className="input" type="url" pattern="https://.*" maxLength={500} title="A link starting with https://" value={form.image} placeholder="https://" onChange={(e) => setForm({ ...form, image: e.target.value })} /></label>
            {form.kind === "item" && <label className="field"><span>How many are available</span><input className="input" type="number" min={0} max={1000000} step={1} value={form.stock} placeholder="Unlimited" onChange={(e) => setForm({ ...form, stock: e.target.value })} /></label>}
          </div>
          {form.kind === "badge" && (
            <p className="reward-preview"><span className="muted small">How it looks</span><strong><ViewerBadge badge={{ name: form.name, emoji: form.emoji.trim(), image: form.image.trim().startsWith("https://") ? form.image.trim() : "" }} />pixelmoth</strong></p>
          )}
          <div className="reward-actions">
            <button className="btn btn-primary" type="submit" disabled={busy || !form.name.trim() || (form.kind === "badge" && !form.emoji.trim() && !form.image.trim())}>{form.id ? "Save item" : "Add item"}</button>
            {form.id && <button className="btn" type="button" onClick={() => setForm(BLANK)}>Cancel</button>}
          </div>
        </form>
      </section>

      <section className="panel">
        <h2>Screen effects</h2>
        <p className="muted small">Viewers type <strong>!redeem</strong> and the name, for example <strong>!redeem noob</strong>, and its name and emoji fill your question overlay for 5 seconds. Your own shop items do this too. Add the ones you want to your shop.</p>
        <ul className="reward-list">
          {EFFECTS.map((e) => {
            const owned = data.items.some((i) => i.effect === e.id);
            return (
              <li key={e.id}>
                <span className="reward-img" aria-hidden="true">{e.emoji}</span>
                <div className="reward-text"><strong>{e.name}</strong><span className="muted small">{e.about} · {formatCoins(e.price)} coins</span></div>
                <div className="reward-actions">
                  <button className="btn btn-sm" type="button" disabled={busy} onClick={() => run(() => testEffect(ownerId, e), "Effect sent to your overlay")}>Test on overlay</button>
                  {owned ? <span className="badge badge-ok">In your shop</span> : <button className="btn btn-sm btn-ok" type="button" disabled={busy} onClick={() => run(() => saveItem(effectItem(e)), `${e.name} is in the shop`)}>Add to shop</button>}
                </div>
              </li>
            );
          })}
        </ul>
        {missing.length > 1 && (
          <div className="reward-actions">
            <button className="btn btn-primary" type="button" disabled={busy} onClick={() => run(async () => { for (const e of missing) await saveItem(effectItem(e)); }, "Screen effects are in the shop")}>Add all {missing.length} to shop</button>
          </div>
        )}
      </section>

      <section className="panel">
        <h2>Your badges and shop</h2>
        {data.items.length === 0 ? <p className="muted">Nothing here yet. Add a badge or an item above.</p> : (
          <ul className="reward-list">
            {data.items.map((item) => (
              <li key={item.id} className={item.active ? "" : "is-off"}>
                <ItemPicture item={item} />
                <div className="reward-text">
                  <strong>{item.name}</strong>
                  <span className="muted small">{item.kind === "badge" ? `Badge at ${formatCoins(item.price)} coins` : `${formatCoins(item.price)} coins · ${item.effect ? "Screen effect" : stockLabel(item)}`}{item.active ? "" : " · Hidden"}</span>
                </div>
                <div className="reward-actions">
                  {item.kind === "badge" && <button className="btn btn-sm" type="button" disabled={busy} onClick={() => run(() => testCelebration(ownerId, item), "Celebration sent to your overlay")}>Test on overlay</button>}
                  <button className="btn btn-sm" type="button" onClick={() => setForm({ id: item.id, name: item.name, image: item.image_url, price: String(item.price), stock: item.stock === null ? "" : String(item.stock), active: item.active, kind: item.kind, emoji: item.emoji, effect: item.effect })}>Edit</button>
                  <button className="btn btn-sm" type="button" disabled={busy} onClick={() => run(() => saveItem({ ...pick(item), active: !item.active }), item.active ? "Item hidden" : "Item is in the shop")}>{item.active ? "Hide" : "Show"}</button>
                  <button className="btn btn-sm btn-danger" type="button" disabled={busy} onClick={() => confirm(item.kind === "badge" ? `Delete ${item.name}? Viewers who reached it drop to the badge below it.` : `Delete ${item.name}? Past redemptions stay in the list.`) && run(() => deleteItem(item.id), "Item deleted")}>Delete</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel">
        <h2>Redemptions</h2>
        {data.redemptions.length === 0 ? <p className="muted">Nothing redeemed yet. Viewers type <strong>!redeem</strong> and the item name in chat while you have QuizCast open.</p> : (
          <ul className="reward-list">
            {data.redemptions.map((r) => (
              <li key={r.id}>
                <div className="reward-text">
                  <strong>{r.name} · {r.item_name}</strong>
                  <span className="muted small">{r.provider} · {formatCoins(r.price)} coins · {new Date(r.created_at).toLocaleString()}</span>
                </div>
                {r.status === "pending" ? (
                  <div className="reward-actions">
                    <button className="btn btn-sm btn-ok" type="button" disabled={busy} onClick={() => run(() => finishRedemption(r.id, "delivered"), "Marked as delivered")}>Mark delivered</button>
                    <button className="btn btn-sm" type="button" disabled={busy} onClick={() => confirm(`Give ${r.name} ${formatCoins(r.price)} coins back?`) && run(() => finishRedemption(r.id, "refunded"), "Coins returned")}>Refund</button>
                  </div>
                ) : (
                  <div className="reward-actions">
                    {r.kind === "badge" && r.status === "delivered" && <button className="btn btn-sm" type="button" disabled={busy} onClick={() => confirm(`Take the badge back and return ${formatCoins(r.price)} coins to ${r.name}?`) && run(() => finishRedemption(r.id, "refunded"), "Coins returned")}>Refund</button>}
                    <span className={`badge${r.status === "delivered" ? " badge-ok" : " badge-soft"}`}>{STATUS[r.status]}</span>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <CommandPanel />

      <RealBlurSetup ownerId={ownerId} />
      <ChatReplySetup site={site} ownerId={ownerId} />

      <section className="panel">
        <h2>Viewer wallets</h2>
        <p className="muted small">Coins viewers can spend in your channel. The 50 largest are shown.</p>
        {data.wallets.length === 0 ? <p className="muted">No wallets yet. A viewer gets one with their first scored answer in chat.</p> : (
          <ul className="reward-list">
            {data.wallets.map((w) => (
              <li key={`${w.provider}:${w.viewer_id}`}>
                <div className="reward-text"><strong>{w.name}</strong><span className="muted small">{w.provider}</span></div>
                <strong>{formatCoins(w.balance)}</strong>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Shell>
  );
}

const pick = ({ id, name, image_url, price, stock, active, kind, emoji, effect }: CoinItem): CoinItem => ({ id, name, image_url, price, stock, active, kind, emoji, effect });
const effectItem = (e: ScreenEffect): Omit<CoinItem, "id"> => ({ name: e.name, image_url: "", price: e.price, stock: null, active: true, kind: "item", emoji: e.emoji, effect: e.id });
const stockLabel = (item: CoinItem) => (item.stock === null ? "Unlimited" : item.stock === 0 ? "Sold out" : `${formatCoins(item.stock)} left`);

function ItemPicture({ item }: { item: CoinItem }) {
  // eslint-disable-next-line @next/next/no-img-element -- streamer-supplied URLs
  return item.image_url ? <img className="reward-img" src={item.image_url} alt="" /> : <span className="reward-img" aria-hidden="true">{item.emoji || item.name[0]}</span>;
}

// Shows that chat is being heard and what happened to each command, so a missing reply is easy to explain.
function CommandPanel() {
  const { accounts, problem, entries } = useCommandLog();
  return (
    <section className="panel" aria-live="polite">
      <h2>Chat commands</h2>
      <p className="muted small">Type <strong>!coins</strong> in your own chat to test. Commands work while QuizCast is open and signed in on your computer, and replies show on your question overlay in OBS.</p>
      {problem && <p className="form-error">{problem}</p>}
      {accounts?.length === 0 && <p className="form-error">No chat connected. Add your channel under <Link href="/account">Account settings</Link>, Chat connection.</p>}
      {accounts?.map((status, i) => <p key={i} className="muted small"><strong>Chat account {i + 1}:</strong> {status}</p>)}
      {entries.length > 0 && (
        <ul className="reward-list">
          {entries.map((e) => (
            <li key={e.id}>
              <div className="reward-text"><strong>{e.name}: {e.command}</strong><span className={e.ok ? "muted small" : "form-error"}>{e.reply}</span></div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// The bot's reply for a custom !coins command. The $(...) parts are filled in by StreamElements.
const chatReply = (site: string, ownerId: string) =>
  `$(customapi ${site}/api/coins?channel=${ownerId}&platform=$(provider)&id=$(sender.twitchid)&name=$(queryescape $(sender)))`;

function ChatReplySetup({ site, ownerId }: { site: string; ownerId: string }) {
  const toast = useToast();
  const reply = chatReply(site, ownerId);
  const copy = () =>
    navigator.clipboard.writeText(reply).then(
      () => toast("Reply copied. Paste it into StreamElements.", "success"),
      () => toast("Could not copy. Select the text and copy it yourself.", "error")
    );
  return (
    <section className="panel chat-reply">
      <h2>Answer !coins in chat</h2>
      <p className="muted small">The StreamElements bot can post each viewer&apos;s coins in Twitch and YouTube chat. It works even when QuizCast is closed. Do this once for each channel:</p>
      <ol className="muted small">
        <li>In StreamElements, switch to your Twitch or YouTube channel and make sure the bot is in that chat as a moderator.</li>
        <li>Open <a href="https://streamelements.com/dashboard/bot/commands" target="_blank" rel="noreferrer">Bot commands</a>, then Custom commands, then Add new command.</li>
        <li>Name it <strong>coins</strong>, paste the reply below, and activate it.</li>
      </ol>
      <code className="chat-reply-code">{reply}</code>
      <button className="btn btn-primary" type="button" onClick={copy}>Copy reply</button>
    </section>
  );
}

// Public list on the scoreboard, so viewers know what to type. Hidden while the shop is empty.
export function ShopList({ ownerId }: { ownerId: string }) {
  const [items, setItems] = useState<CoinItem[]>([]);
  useEffect(() => {
    if (isCloud) listItems(ownerId, true).then(setItems).catch(() => {});
  }, [ownerId]);
  const badges = items.filter((i) => i.kind === "badge");
  const shop = items.filter((i) => i.kind === "item");
  return (
    <>
      {badges.length > 0 && (
        <section className="reward-shop">
          <h2>Badges to reach</h2>
          <p className="muted">Win enough Auric coins and the badge appears next to your name. It costs nothing, and you keep it if your coins go down.</p>
          <ul className="reward-list">
            {badges.map((item) => (
              <li key={item.id}>
                <ItemPicture item={item} />
                <div className="reward-text"><strong>{item.name}</strong></div>
                <strong>{formatCoins(item.price)}</strong>
              </li>
            ))}
          </ul>
        </section>
      )}
      {shop.length > 0 && (
        <section className="reward-shop">
          <h2>Spend your coins</h2>
          <p className="muted">While the stream is live, type <strong>!redeem</strong> and the item name in chat. Type <strong>!coins</strong> to see what you can spend. Only coins won in chat can be spent.</p>
          <ul className="reward-list">
            {shop.map((item) => (
              <li key={item.id}>
                <ItemPicture item={item} />
                <div className="reward-text"><strong>{item.name}</strong><span className="muted small">{findEffect(item.effect)?.about ?? stockLabel(item)}</span></div>
                <strong>{formatCoins(item.price)}</strong>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <main className="container questions-page">
      <h1>Rewards</h1>
      <p className="muted">Badges your viewers reach, and items they buy, with the Auric coins they win in your chat.</p>
      <div className="questions-grid">{children}</div>
    </main>
  );
}
