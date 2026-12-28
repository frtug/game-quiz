// Talks to OBS on the same computer through its built-in WebSocket server (OBS 28 or newer), so the Blur effect can show
// the real game blurred. The password travels only in the part of the overlay link after "#", which browsers never send to
// a server. Do not put it in the database: anyone can read what the overlay loads.

export type ObsLogin = { port: number; password: string };
type Rect = { left: number; top: number; width: number; height: number };
type Transform = {
  sourceWidth: number; sourceHeight: number; positionX: number; positionY: number; scaleX: number; scaleY: number; alignment: number;
  cropLeft: number; cropRight: number; cropTop: number; cropBottom: number;
  boundsType: string; boundsAlignment: number; boundsWidth: number; boundsHeight: number;
};
type SceneItem = { sourceName: string; inputKind: string | null; isGroup: boolean | null; sceneItemEnabled: boolean; sceneItemIndex: number; sceneItemTransform: Transform };
// One picture of a source, and where that whole picture sits on the OBS canvas.
type Layer = { source: string; rect: Rect };

export const DEFAULT_PORT = 4455;
const TIMEOUT_MS = 2500;
const SHOT_WIDTH = 480; // plenty for a blurred picture

export const obsHash = ({ port, password }: ObsLogin) => `#obs=${port}:${encodeURIComponent(password)}`;

export function readObsHash(hash: string): ObsLogin | null {
  const match = hash.match(/^#obs=(\d{1,5}):(.*)$/);
  if (!match) return null;
  try {
    return { port: Number(match[1]), password: decodeURIComponent(match[2]) };
  } catch {
    return null;
  }
}

const sha256 = async (text: string) => {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
  return btoa(String.fromCharCode(...bytes));
};

export type Obs = { call: <T>(type: string, data?: object) => Promise<T>; close: () => void };

// Rejects with a sentence the streamer can act on.
export function connectObs({ port, password }: ObsLogin): Promise<Obs> {
  return new Promise((resolve, reject) => {
    const waiting = new Map<string, { ok: (data: never) => void; fail: (err: Error) => void }>();
    let next = 0;
    let ready = false;
    const socket = new WebSocket(`ws://127.0.0.1:${port}`);
    const fail = (text: string) => {
      clearTimeout(timer);
      reject(new Error(text));
      for (const w of waiting.values()) w.fail(new Error(text));
      waiting.clear();
      socket.close();
    };
    const timer = setTimeout(() => fail("OBS did not answer."), TIMEOUT_MS);
    const call: Obs["call"] = (type, data = {}) =>
      new Promise((ok, no) => {
        if (socket.readyState !== WebSocket.OPEN) return no(new Error("OBS closed the connection."));
        const id = String(++next);
        waiting.set(id, { ok: ok as (data: never) => void, fail: no });
        socket.send(JSON.stringify({ op: 6, d: { requestType: type, requestId: id, requestData: data } }));
      });
    socket.onclose = (e) =>
      fail(e.code === 4009 ? "OBS says the password is wrong." : ready ? "OBS closed the connection." : "Could not reach OBS. Is it open on this computer, with the WebSocket server on?");
    socket.onmessage = async (e) => {
      const { op, d } = JSON.parse(e.data);
      if (op === 0) {
        const auth = d.authentication;
        const authentication = auth && (await sha256((await sha256(password + auth.salt)) + auth.challenge));
        if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ op: 1, d: { rpcVersion: 1, eventSubscriptions: 0, ...(auth && { authentication }) } }));
      } else if (op === 2) {
        ready = true;
        clearTimeout(timer);
        resolve({ call, close: () => socket.close() });
      } else if (op === 7) {
        const w = waiting.get(d.requestId);
        waiting.delete(d.requestId);
        if (d.requestStatus.result) w?.ok((d.responseData ?? {}) as never);
        else w?.fail(new Error(d.requestStatus.comment || `OBS refused ${d.requestType}.`));
      }
    };
  });
}

// OBS alignment: 1 left, 2 right, 4 top, 8 bottom, 0 centre. Returns the share of the free space that goes before the picture.
const share = (alignment: number, start: number, end: number) => (alignment & start ? 0 : alignment & end ? 1 : 0.5);

// Where the uncropped picture of a scene item lands on the canvas. Rotation is ignored, which a strong blur hides.
export function pictureRect(t: Transform): Rect {
  const w = Math.max(1, t.sourceWidth - t.cropLeft - t.cropRight);
  const h = Math.max(1, t.sourceHeight - t.cropTop - t.cropBottom);
  let sx = Math.abs(t.scaleX);
  let sy = Math.abs(t.scaleY);
  let boxW = w * sx;
  let boxH = h * sy;
  let inX = 0;
  let inY = 0;
  if (t.boundsType && t.boundsType !== "OBS_BOUNDS_NONE") {
    const fx = t.boundsWidth / w;
    const fy = t.boundsHeight / h;
    const fit = { OBS_BOUNDS_SCALE_INNER: Math.min(fx, fy), OBS_BOUNDS_SCALE_OUTER: Math.max(fx, fy), OBS_BOUNDS_SCALE_TO_WIDTH: fx, OBS_BOUNDS_SCALE_TO_HEIGHT: fy, OBS_BOUNDS_MAX_ONLY: Math.min(1, fx, fy) }[t.boundsType];
    sx = fit ?? fx; // OBS_BOUNDS_STRETCH fills the box
    sy = fit ?? fy;
    boxW = t.boundsWidth;
    boxH = t.boundsHeight;
    inX = (boxW - w * sx) * share(t.boundsAlignment, 1, 2);
    inY = (boxH - h * sy) * share(t.boundsAlignment, 4, 8);
  }
  return {
    left: t.positionX - boxW * share(t.alignment, 1, 2) + inX - t.cropLeft * sx,
    top: t.positionY - boxH * share(t.alignment, 4, 8) + inY - t.cropTop * sy,
    width: t.sourceWidth * sx,
    height: t.sourceHeight * sy,
  };
}

const PICTURES = /capture|dshow|v4l2|pipewire|ffmpeg|vlc|ndi|image_source|slideshow/;

// The topmost game, camera or video under a point of the canvas. A source that contains a browser source is skipped,
// because it could be this overlay, and the glass would then show itself.
export async function layerAt(obs: Obs, scene: string, x: number, y: number): Promise<Layer | null> {
  const { sceneItems } = await obs.call<{ sceneItems: SceneItem[] }>("GetSceneItemList", { sceneName: scene });
  for (const item of [...sceneItems].sort((a, b) => b.sceneItemIndex - a.sceneItemIndex)) {
    if (!item.sceneItemEnabled || !item.sceneItemTransform.sourceWidth) continue;
    if (item.inputKind) {
      if (!PICTURES.test(item.inputKind) || /audio|wasapi|pulse/.test(item.inputKind)) continue;
    } else {
      const inside = await obs.call<{ sceneItems: SceneItem[] }>(item.isGroup ? "GetGroupSceneItemList" : "GetSceneItemList", { sceneName: item.sourceName });
      if (inside.sceneItems.some((i) => !i.inputKind || i.inputKind === "browser_source")) continue;
    }
    const rect = pictureRect(item.sceneItemTransform);
    const { sourceWidth: sw, sourceHeight: sh, cropLeft, cropRight, cropTop, cropBottom } = item.sceneItemTransform;
    const px = ((x - rect.left) / rect.width) * sw;
    const py = ((y - rect.top) / rect.height) * sh;
    if (px >= cropLeft && px <= sw - cropRight && py >= cropTop && py <= sh - cropBottom) return { source: item.sourceName, rect };
  }
  return null;
}

export async function picture(obs: Obs, source: string): Promise<HTMLImageElement> {
  const { imageData } = await obs.call<{ imageData: string }>("GetSourceScreenshot", { sourceName: source, imageFormat: "jpg", imageWidth: SHOT_WIDTH, imageCompressionQuality: 60 });
  const img = new Image();
  img.src = imageData;
  await img.decode();
  return img;
}

export async function currentScene(obs: Obs): Promise<{ scene: string; width: number; height: number }> {
  const [{ currentProgramSceneName }, video] = await Promise.all([
    obs.call<{ currentProgramSceneName: string }>("GetCurrentProgramScene"),
    obs.call<{ baseWidth: number; baseHeight: number }>("GetVideoSettings"),
  ]);
  return { scene: currentProgramSceneName, width: video.baseWidth, height: video.baseHeight };
}
