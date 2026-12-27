const COUNT = 20;

// Countdown lamps: one row of lights that go dark from the right as time runs out.
// Used by the quiz page and the OBS overlay, so viewers and streamer see the same clock.
export function Lamps({ share, low = false }: { share: number; low?: boolean }) {
  const lit = Math.ceil(Math.max(0, Math.min(1, share)) * COUNT);
  return (
    <span className={`lamps${low ? " is-low" : ""}`} aria-hidden="true">
      {Array.from({ length: COUNT }, (_, i) => (
        <i key={i} className={i < lit ? "is-lit" : ""} />
      ))}
    </span>
  );
}
