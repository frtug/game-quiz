"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { answerFromChat, openChat, toGuess } from "@/lib/chat";
import { DIFFICULTIES, QUESTION_KINDS, QUIZ_DEFAULTS, type Game, type GameMode } from "@/lib/config";
import type { Question, OverlayState } from "@/lib/types";
import { fetchChatTokens, isCloud, listMyQuestions, listQuestions, markRoundAnswers, publishOverlay, submitGuess } from "@/lib/store";
import { useStoredState } from "@/lib/use-stored-state";
import { modeArt, useLibrary } from "@/lib/use-library";
import { useAuth, useToast } from "./providers";
import { QuizPlayer } from "./quiz-player";
import { QuestionManager } from "./question-manager";
import { FiltersDrawer, type QuizSettings } from "./filters-drawer";
import { coinCommand, runCoinCommand, walletMissing } from "@/lib/coins";
import { GuessFeed } from "./guess-feed";

export function GameView({ game, initialMode = "all" }: { game: Game; initialMode?: string }) {
  const defaults: QuizSettings = useMemo(
    () => ({
      ...QUIZ_DEFAULTS,
      types: Object.keys(QUESTION_KINDS),
      difficulties: DIFFICULTIES.map((d) => d.id),
    }),
    []
  );
  const [settings, setSettings] = useStoredState<QuizSettings>(`gamequiz:settings:${game.id}`, defaults);

  const { user, ready, openAuth } = useAuth();
  const toast = useToast();

  const [tab, setTab] = useState<"play" | "manage">("play");
  const [modeId, setModeId] = useState<string>(initialMode);
  const [bank, setBank] = useState<Question[]>([]); // approved questions, used to play
  const [mine, setMine] = useState<Question[]>([]); // the user's own questions, any status, for the Questions tab
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [overlayOn, setOverlayOn] = useState(false);
  const library = useLibrary();
  const [round, setRound] = useState<{ roundId: string; answer: string | null; revealed: boolean }>({ roundId: "", answer: null, revealed: false });
  const markedRound = useRef("");

  // The streamer's StreamElements overlay tokens, one per platform account. Empty when they have not connected chat.
  const [chatTokens, setChatTokens] = useState<string[]>([]);
  const roundRef = useRef(round);
  const seenChat = useRef(new Set<string>());
  const lastCommand = useRef(new Map<string, number>());
  const commandFailed = useRef(false); // tell the streamer once, not on every command
  useEffect(() => {
    roundRef.current = round;
  }, [round]);
  useEffect(() => {
    if (!user || !isCloud) return setChatTokens([]);
    fetchChatTokens(user.id).then(setChatTokens).catch(() => setChatTokens([]));
  }, [user]);
  // While a question runs, "!quiz <answer>" from chat is saved as a guess for that question. Repeats are skipped.
  useEffect(() => {
    if (!chatTokens.length || !user || !isCloud) return;
    return openChat(
      chatTokens,
      (msg) => {
        const command = coinCommand(msg.text);
        if (command) {
          // One command every few seconds per viewer keeps the overlay readable.
          const who = `${msg.provider}:${msg.viewerId}`;
          if (Date.now() - (lastCommand.current.get(who) ?? 0) < 5000) return;
          lastCommand.current.set(who, Date.now());
          runCoinCommand(user.id, msg, command).catch((err) => {
            if (commandFailed.current) return;
            commandFailed.current = true;
            toast(walletMissing(err) ? "Viewers cannot use coins yet. Open Rewards to finish the setup." : "A viewer's coin command failed. Check your connection.", "error");
          });
          return;
        }
        const r = roundRef.current;
        if (!r.roundId || !r.answer || r.revealed) return;
        const answer = answerFromChat(msg.text);
        const guess = answer ? toGuess(msg.name, answer) : null;
        if (!guess) return;
        const key = `${r.roundId}|${msg.provider}:${msg.viewerId || guess.name}|${guess.guess.toLowerCase()}`;
        if (seenChat.current.has(key)) return;
        seenChat.current.add(key);
        submitGuess(user.id, r.roundId, guess.name, guess.guess, { provider: msg.provider, id: msg.viewerId }).catch((err) =>
          toast(err instanceof Error ? err.message : "Could not save a chat answer", "error")
        );
      },
      (i, text) => {
        if (text.startsWith("StreamElements rejected")) toast(`Chat account ${i + 1}: ${text}. Check it in Account settings.`, "error");
      }
    );
  }, [chatTokens, user, toast]);

  // When a question is revealed, every chat answer to it is scored in Auric coins.
  useEffect(() => {
    if (!round.revealed || !round.answer || !round.roundId || !user || !isCloud) return;
    if (markedRound.current === round.roundId) return;
    markedRound.current = round.roundId;
    markRoundAnswers(user.id, round.roundId, round.answer).catch((err) =>
      toast(err instanceof Error ? err.message : "Could not score the answers", "error")
    );
  }, [round, user, toast]);

  const mode: GameMode | null = game.modes.find((m) => m.id === modeId) ?? null;
  const modeCount = (id: string | null) => bank.filter((q) => !id || q.mode === id).length;

  const loadBank = useCallback(async () => {
    if (!ready) return;
    try {
      const [approved, own] = await Promise.all([listQuestions(game.id), listMyQuestions(user, game.id)]);
      setBank(approved);
      setMine(own);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not load questions", "error");
    }
  }, [ready, game.id, toast, user]);

  useEffect(() => {
    loadBank();
  }, [loadBank, user?.id]);

  // Overlay goes live automatically for a signed-in streamer, so starting a quiz sends it to OBS.
  // It turns off on sign-out and comes back on for the next sign-in.
  useEffect(() => {
    setOverlayOn(!!user && isCloud);
  }, [user?.id]);

  const publish = useCallback(
    (state: OverlayState) => publishOverlay(user, state),
    [user]
  );

  const sendToOverlay = overlayOn && !!user && isCloud;

  return (
    <main className="container game-centered">
      <section className="hero" style={{ ["--accent" as string]: game.accent }}>
        <div className="hero-text">
          <h1>{game.name} quiz</h1>
          <p>Run a live quiz on stream, one question at a time, or manage the questions it uses.</p>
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
        {game.modes.length > 0 && (
          <div className="mode-bar" role="tablist" aria-label="Quiz mode">
            {[{ id: "all", label: "All", noun: "" }, ...game.modes].map((m) => (
              <button
                key={m.id}
                role="tab"
                aria-selected={modeId === m.id}
                className={`mode-chip${modeId === m.id ? " is-active" : ""}`}
                onClick={() => setModeId(m.id)}
              >
                {modeArt(library, m.id) && (
                  // eslint-disable-next-line @next/next/no-img-element -- official CDN URLs
                  <img className="chip-art" src={modeArt(library, m.id)} alt="" />
                )}
                {m.label}
                <span className="mode-count">{modeCount(m.id === "all" ? null : m.id)}</span>
              </button>
            ))}
          </div>
        )}

        <div className="stage-grid">
          <QuizPlayer
            game={game}
            mode={mode}
            bank={bank}
            settings={settings}
            sendToOverlay={sendToOverlay}
            chatEnabled={chatTokens.length > 0}
            publish={publish}
            active={tab === "play"}
            onRound={setRound}
            onOpenFilters={() => setDrawerOpen(true)}
          />

          <aside className="rail">
            <GuessFeed enabled={overlayOn && !!user && isCloud} ownerId={user?.id ?? null} roundId={round.roundId} answer={round.answer} />
            <div className="panel">
              <h3>This quiz</h3>
              <dl className="stats">
                <div><dt>In bank</dt><dd>{modeCount(mode?.id ?? null)}</dd></div>
                <div><dt>Seconds / question</dt><dd>{settings.seconds}</dd></div>
                <div><dt>Formats</dt><dd>{settings.types.length} of {Object.keys(QUESTION_KINDS).length}</dd></div>
                <div><dt>Difficulty</dt><dd>{settings.difficulties.length} of {DIFFICULTIES.length}</dd></div>
              </dl>
              <button className="btn btn-sm btn-block" type="button" onClick={() => setDrawerOpen(true)}>Adjust filters</button>
            </div>
          </aside>
        </div>
      </div>

      <div hidden={tab !== "manage"}>
        <QuestionManager
          game={game}
          bank={mine}
          user={user}
          ready={ready}
          onOpenAuth={openAuth}
          onChanged={loadBank}
        />
      </div>

      <FiltersDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        settings={settings}
        defaults={defaults}
        onChange={setSettings}
      />
    </main>
  );
}
