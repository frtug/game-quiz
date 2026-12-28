// Short overlay sounds made with Web Audio, no files needed.
type Note = { at: number; from: number; to?: number; length: number };

function play(notes: Note[], volume: number) {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const start = ctx.currentTime;
    for (const n of notes) {
      const t = start + n.at;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(n.from, t);
      if (n.to) osc.frequency.exponentialRampToValueAtTime(n.to, t + 0.12);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(volume, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + n.length);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + n.length + 0.02);
      if (n === notes[notes.length - 1]) osc.onended = () => void ctx.close();
    }
  } catch {
    // Audio is optional; ignore if the browser blocks it.
  }
}

// A two-tone "pop" when the answer appears.
export const playPop = () => play([{ at: 0, from: 620, to: 1240, length: 0.26 }], 0.16);

// A rising C major chord when somebody earns a badge.
export const playFanfare = () => play([523, 659, 784, 1047].map((from, i) => ({ at: i * 0.12, from, length: i === 3 ? 0.7 : 0.24 })), 0.13);

// The Bomb effect: a falling whistle, then a rumble when the blast starts 1.5 seconds in.
export function playNuke() {
  play([{ at: 0.7, from: 900, length: 0.3 }, { at: 0.9, from: 700, length: 0.3 }, { at: 1.1, from: 520, length: 0.3 }, { at: 1.3, from: 380, length: 0.25 }], 0.07);
  try {
    const ctx = new AudioContext();
    const noise = ctx.createBufferSource();
    noise.buffer = ctx.createBuffer(1, ctx.sampleRate * 2.4, ctx.sampleRate);
    const data = noise.buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const low = ctx.createBiquadFilter();
    low.type = "lowpass";
    const t = ctx.currentTime + 1.5;
    low.frequency.setValueAtTime(700, t);
    low.frequency.exponentialRampToValueAtTime(70, t + 2.2);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.4, t + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 2.3);
    noise.connect(low).connect(gain).connect(ctx.destination);
    noise.start(t);
    noise.onended = () => void ctx.close();
  } catch {
    // Audio is optional; ignore if the browser blocks it.
  }
}

// Screen effects: three falling notes, or a slow low bell.
export const playSad = () => play([392, 349, 311, 262].map((from, i) => ({ at: i * 0.22, from, length: i === 3 ? 0.8 : 0.26 })), 0.12);
export const playLow = () => play([196, 147].map((from, i) => ({ at: i * 0.7, from, length: 1.1 })), 0.16);
