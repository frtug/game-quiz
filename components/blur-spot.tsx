import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { connectObs, currentScene, layerAt, picture, readObsHash, type Obs } from "@/lib/obs-link";

const SPOT = 400; // pixels
const SHRINK = 4; // the canvas is drawn this much smaller, because it is blurred anyway
const BLEED = 80; // drawn past the edges, so the blur does not fade out there
const FRAME_MS = 70;
const PATIENCE_MS = 900; // how long the glass waits for OBS before it shows without the game

type Place = { left: number; top: number };

// Draws what is under the glass onto the canvas until stopped: first one still of the whole scene, taken before the glass
// is visible, then live pictures of the game or camera at that spot.
async function showGame(obs: Obs, canvas: HTMLCanvasElement, at: Place, onFirst: () => void, stopped: () => boolean) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { scene, width, height } = await currentScene(obs);
  // The overlay is assumed to fill the OBS canvas, as the setup says.
  const kx = innerWidth / width;
  const ky = innerHeight / height;
  const draw = (img: HTMLImageElement, r: { left: number; top: number; width: number; height: number }) =>
    ctx.drawImage(img, (r.left * kx - at.left + BLEED) / SHRINK, (r.top * ky - at.top + BLEED) / SHRINK, (r.width * kx) / SHRINK, (r.height * ky) / SHRINK);

  const [still, layer] = await Promise.all([
    picture(obs, scene),
    layerAt(obs, scene, (at.left + SPOT / 2) / kx, (at.top + SPOT / 2) / ky).catch(() => null),
  ]);
  if (stopped()) return;
  draw(still, { left: 0, top: 0, width, height });
  onFirst();
  while (layer && !stopped()) {
    const started = performance.now();
    draw(await picture(obs, layer.source), layer.rect);
    await new Promise((r) => setTimeout(r, Math.max(0, FRAME_MS - (performance.now() - started))));
  }
}

// A pane of frosted glass over a random spot, but not on the question card or the message, which would hide it.
// With an OBS login in the link it shows the real game blurred. Without one, or if OBS does not answer, soft colours.
export function BlurSpot() {
  const [at, setAt] = useState<Place | null>(null);
  const [look, setLook] = useState<"waiting" | "game" | "colours">("waiting");
  const canvas = useRef<HTMLCanvasElement>(null);

  useLayoutEffect(() => {
    const taken = [...document.querySelectorAll(".overlay-stage > *, .coin-notice")].map((el) => el.getBoundingClientRect());
    const pick = () => ({ left: Math.random() * Math.max(0, innerWidth - SPOT), top: Math.random() * Math.max(0, innerHeight - SPOT) });
    const free = (p: Place) => taken.every((r) => p.left > r.right || p.left + SPOT < r.left || p.top > r.bottom || p.top + SPOT < r.top);
    let spot = pick();
    for (let i = 0; i < 60 && !free(spot); i++) spot = pick();
    setAt(spot);
  }, []);

  useEffect(() => {
    if (!at) return;
    const login = readObsHash(location.hash);
    const plain = () => setLook((l) => (l === "waiting" ? "colours" : l));
    if (!login) return plain();
    let over = false;
    let obs: Obs | null = null;
    const timer = setTimeout(plain, PATIENCE_MS);
    connectObs(login)
      .then((o) => {
        obs = o;
        if (over) return o.close();
        return showGame(o, canvas.current!, at, () => setLook((l) => (l === "waiting" ? "game" : l)), () => over);
      })
      .catch((err) => {
        if (!over) console.warn("Blur without the game:", err);
        plain();
      });
    return () => {
      over = true;
      clearTimeout(timer);
      obs?.close();
    };
  }, [at]);

  if (!at) return null;
  const size = (SPOT + BLEED * 2) / SHRINK;
  return (
    <div className="fx fx-spot" aria-hidden="true">
      <div className={`fx-patch is-${look}`} style={{ ...at, width: SPOT, height: SPOT }}>
        <div>
          {look === "colours" && Array.from({ length: 5 }, (_, i) => <span key={i} />)}
          <canvas ref={canvas} width={size} height={size} style={{ left: -BLEED, top: -BLEED, width: SPOT + BLEED * 2, height: SPOT + BLEED * 2 }} />
        </div>
      </div>
    </div>
  );
}
