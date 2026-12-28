// The Bomb effect: a fighter jet crosses the screen and drops a bomb, then the blast covers everything for 2 seconds.
// The times are in app/overlay.css (.nuke-*) and lib/sound.ts (playNuke). No flashing: the blast fades in once and out once.
export function NukeEffect() {
  return (
    <div className="fx fx-nuke" aria-hidden="true">
      <svg className="nuke-jet" viewBox="0 0 460 150">
        <path className="nuke-flame" d="M62 74 2 82l60 10z" fill="#ffb02e" />
        <path d="M96 66 58 10h34l64 48z" fill="#5d687a" />
        <path d="M58 68 96 60l150-6c70-2 140 8 206 30-66 14-140 20-206 18L70 98z" fill="#8f9bad" />
        <path d="M58 84h394c-66 14-140 20-206 18L70 98z" fill="#6c788b" />
        <path d="M282 55c22-22 62-20 88 9l-20 4c-24-3-46-6-68-13z" fill="#8fd6ff" />
        <path d="M282 86 168 142h-38l56-56z" fill="#4c5667" />
        <path d="M118 88 74 112H52l24-24z" fill="#4c5667" />
      </svg>
      <svg className="nuke-bomb" viewBox="0 0 60 130">
        <path d="M14 4h32l-6 30H20z" fill="#4c5667" />
        <path d="M30 22c22 18 24 62 0 104C6 84 8 40 30 22z" fill="#2b313d" />
        <path d="M13 62h34v12H13z" fill="#ffd34d" />
      </svg>
      <div className="nuke-blast">
        <span className="nuke-wave" />
        <svg className="nuke-cloud" viewBox="0 0 600 600">
          <path d="M250 600c26-90 26-180 14-270h72c-12 90-12 180 14 270z" fill="#c2410c" />
          <path d="M276 600c12-90 12-180 6-270h36c-6 90-6 180 6 270z" fill="#ffb347" />
          <ellipse cx="300" cy="372" rx="150" ry="26" fill="#9a3412" />
          <g fill="#9a3412"><circle cx="150" cy="238" r="88" /><circle cx="450" cy="238" r="88" /><circle cx="232" cy="160" r="104" /><circle cx="368" cy="160" r="104" /><circle cx="300" cy="258" r="100" /></g>
          <g fill="#ea580c"><circle cx="172" cy="226" r="64" /><circle cx="428" cy="226" r="64" /><circle cx="244" cy="162" r="78" /><circle cx="356" cy="162" r="78" /><circle cx="300" cy="244" r="76" /></g>
          <g fill="#ffc247"><circle cx="206" cy="214" r="36" /><circle cx="394" cy="214" r="36" /><circle cx="262" cy="164" r="48" /><circle cx="338" cy="164" r="48" /><circle cx="300" cy="220" r="48" /></g>
        </svg>
      </div>
    </div>
  );
}
