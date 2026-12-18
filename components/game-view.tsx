"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { DIFFICULTIES, GAME_TYPES, QUIZ_DEFAULTS, type Game } from "@/lib/config";
import type { Question } from "@/lib/types";
import { isCloud, listQuestions } from "@/lib/store";
import { useStoredState } from "@/lib/use-stored-state";
import { useAuth, useToast } from "./providers";
import { QuizPlayer } from "./quiz-player";
import { QuestionManager } from "./question-manager";
import { FiltersDrawer, type QuizSettings } from "./filters-drawer";

export function GameView({ game }: { game: Game }) {
  const types = useMemo(() => GAME_TYPES[game.id] ?? [], [game.id]);
  const defaults: QuizSettings = useMemo(
    () => ({
      ...QUIZ_DEFAULTS,
      types: types.map((t) => t.id),
      difficulties: DIFFICULTIES.map((d) => d.id),
    }),
    [types]
  );
  const [settings, setSettings] = useStoredState<QuizSettings>(`gamequiz:settings:${game.id}`, defaults);

  const { user, ready, openAuth } = useAuth();
  const toast = useToast();
  const gated = isCloud && !user;

  const [tab, setTab] = useState<"play" | "manage">("play");
  const [bank, setBank] = useState<Question[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const loadBank = useCallback(async () => {
    if (!ready) return;
    if (gated) {
      setBank([]);
      return;
    }
    try {
      setBank(await listQuestions(game.id));
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not load questions", "error");
      setBank([]);
    }
  }, [ready, gated, game.id, toast]);

  useEffect(() => {
    loadBank();
  }, [loadBank, user?.id]);

  return (
    <main className="container">
      <section className="page-head">
        <div>
          <h1>{game.name}</h1>
          <p className="muted">Run a live quiz on stream, or manage the questions it uses.</p>
        </div>
        <div className="tabs" role="tablist" aria-label="Sections">
          <button className={`tab${tab === "play" ? " is-active" : ""}`} role="tab" aria-selected={tab === "play"} onClick={() => setTab("play")}>
            Play
          </button>
          <button className={`tab${tab === "manage" ? " is-active" : ""}`} role="tab" aria-selected={tab === "manage"} onClick={() => setTab("manage")}>
            Questions
          </button>
        </div>
      </section>

      <div hidden={tab !== "play"}>
        <QuizPlayer
          active={tab === "play"}
          types={types}
          bank={bank}
          settings={settings}
          gated={gated}
          onOpenAuth={openAuth}
          onOpenFilters={() => setDrawerOpen(true)}
        />
      </div>

      <div hidden={tab !== "manage"}>
        <QuestionManager
          game={game}
          types={types}
          bank={bank}
          gated={gated}
          onOpenAuth={openAuth}
          onChanged={loadBank}
        />
      </div>

      <FiltersDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        types={types}
        settings={settings}
        defaults={defaults}
        onChange={setSettings}
      />
    </main>
  );
}
