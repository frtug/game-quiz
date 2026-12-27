"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { openChat } from "@/lib/chat";
import { coinCommand, runCoinCommand, walletMissing } from "@/lib/coins";
import { CHAT_ACCOUNTS_CHANGED, fetchChatTokens, isCloud } from "@/lib/store";
import { useAuth } from "./providers";

// What the listener is doing, shown on the Rewards page so a streamer can see why a command got no reply.
type Entry = { id: string; name: string; command: string; reply: string; ok: boolean };
type Log = { accounts: string[] | null; problem: string; entries: Entry[] }; // accounts: status of each chat account
const EMPTY: Log = { accounts: null, problem: "", entries: [] };
let log = EMPTY;
const watchers = new Set<() => void>();
const update = (change: Partial<Log>) => {
  log = { ...log, ...change };
  watchers.forEach((w) => w());
};
const watch = (w: () => void) => {
  watchers.add(w);
  return () => void watchers.delete(w);
};
export const useCommandLog = () => useSyncExternalStore(watch, () => log, () => EMPTY);

// Pages viewers or OBS open. They never answer chat.
const PUBLIC_PAGES = /^\/(overlay|guess|scoreboard)\//;

// Answers !coins and !redeem while the signed-in streamer has any QuizCast page open.
export function CoinCommands() {
  const { user } = useAuth();
  const ownerId = user?.id ?? "";
  const listen = isCloud && !!ownerId && !PUBLIC_PAGES.test(usePathname() ?? "");
  const [tokens, setTokens] = useState<string[]>([]);

  useEffect(() => {
    if (!listen) return setTokens([]);
    let active = true;
    const load = () =>
      fetchChatTokens(ownerId)
        .then((t) => {
          if (!active) return;
          setTokens(t);
          update({ accounts: t.map(() => "Connecting..."), problem: "" });
        })
        .catch((err) => active && update({ problem: `Could not load your chat accounts: ${err?.message ?? "unknown error"}` }));
    load();
    window.addEventListener(CHAT_ACCOUNTS_CHANGED, load);
    return () => {
      active = false;
      window.removeEventListener(CHAT_ACCOUNTS_CHANGED, load);
    };
  }, [listen, ownerId]);

  useEffect(() => {
    if (!tokens.length || !ownerId) return;
    const last = new Map<string, number>();
    return openChat(
      tokens,
      (msg) => {
        const command = coinCommand(msg.text);
        if (!command) return;
        // One command every few seconds per viewer keeps the overlay readable.
        const who = `${msg.provider}:${msg.viewerId || msg.name}`;
        if (Date.now() - (last.get(who) ?? 0) < 5000) return;
        last.set(who, Date.now());
        const note = (reply: string, ok: boolean) =>
          update({ entries: [{ id: crypto.randomUUID(), name: msg.name, command: msg.text.slice(0, 80), reply, ok }, ...log.entries].slice(0, 10) });
        runCoinCommand(ownerId, msg, command)
          .then((reply) => reply && note(reply, true))
          .catch((err) => note(walletMissing(err) ? "Failed: run supabase/coin-wallet.sql in the Supabase SQL Editor." : `Failed: ${err?.message ?? "unknown error"}`, false));
      },
      (i, text) => update({ accounts: tokens.map((_, n) => (n === i ? text : log.accounts?.[n] ?? "Connecting...")) })
    );
  }, [tokens, ownerId]);

  return null;
}
