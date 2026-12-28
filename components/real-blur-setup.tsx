"use client";

import { useState } from "react";
import { connectObs, currentScene, DEFAULT_PORT, obsHash, picture } from "@/lib/obs-link";
import { useToast } from "./providers";

// Makes an overlay link that also holds the OBS WebSocket password, so the Blur effect can show the real game.
// The password is not saved anywhere by QuizCast: it stays in this form and in the link.
export function RealBlurSetup({ ownerId }: { ownerId: string }) {
  const toast = useToast();
  const [password, setPassword] = useState("");
  const [port, setPort] = useState(String(DEFAULT_PORT));
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const login = { port: Number(port), password: password.trim() };
  const portOk = Number.isInteger(login.port) && login.port > 0 && login.port < 65536;

  const test = async () => {
    setBusy(true);
    setResult(null);
    try {
      const obs = await connectObs(login);
      try {
        const { scene } = await currentScene(obs);
        await picture(obs, scene);
        setResult({ ok: true, text: `Connected to OBS. Your scene is "${scene}". Now copy the link.` });
      } finally {
        obs.close();
      }
    } catch (err) {
      setResult({ ok: false, text: err instanceof Error ? err.message : "Could not reach OBS." });
    } finally {
      setBusy(false);
    }
  };
  const copy = () =>
    navigator.clipboard.writeText(`${location.origin}/overlay/${ownerId}${obsHash(login)}`).then(
      () => toast("Link copied. Paste it into the overlay's Browser Source in OBS.", "success"),
      () => toast("Could not copy the link. Try again.", "error")
    );

  return (
    <section className="panel chat-reply">
      <h2>Blur your real game</h2>
      <p className="muted small">Without this, <strong>!redeem blur</strong> shows frosted glass in its own colours. With it, the glass shows your game or camera, blurred. You need OBS 28 or newer on this computer.</p>
      <ol className="muted small">
        <li>In OBS open Tools, then WebSocket Server Settings. Tick Enable WebSocket server, keep Enable Authentication on, and press Apply.</li>
        <li>Press Show Connect Info and copy the server password into the box below.</li>
        <li>Press Test connection, then Copy overlay link.</li>
        <li>In OBS open the properties of your question overlay and replace its URL with this link. The overlay must fill the whole canvas.</li>
      </ol>
      <div className="form-grid">
        <label className="field"><span>OBS server password</span><input type="password" autoComplete="off" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        <label className="field"><span>Server port</span><input type="text" inputMode="numeric" value={port} onChange={(e) => setPort(e.target.value.trim())} /></label>
      </div>
      <div className="reward-actions">
        <button className="btn" type="button" disabled={busy || !portOk} onClick={test}>{busy ? "Testing…" : "Test connection"}</button>
        <button className="btn btn-primary" type="button" disabled={!portOk || !login.password} onClick={copy}>Copy overlay link</button>
      </div>
      {result && <p className={result.ok ? "small" : "form-error"} role="status">{result.text}</p>}
      <p className="muted small">The link contains your OBS password, so do not show or share it. QuizCast does not save it. If you change the password in OBS, make a new link.</p>
    </section>
  );
}
