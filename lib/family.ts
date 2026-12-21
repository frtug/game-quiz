/** Tools run by the same owner as QuizCast. Fogcast is the new name for Realm Archive / Realm Explorer. */
export const FOG_SITE = "https://dbd.cabon.in";

export type FamilyTool = {
  id: string;
  name: string;
  summary: string;
  href: string;
  external: boolean;
};

export const FOGCAST_TOOLS: FamilyTool[] = [
  { id: "map", name: "Map overlay", summary: "Show the current Dead by Daylight map on stream, updated from any device.", href: `${FOG_SITE}/map`, external: true },
  { id: "chase", name: "Chase timer", summary: "A live chase timer with a strength meter for your OBS scene.", href: `${FOG_SITE}/chase`, external: true },
  { id: "streak", name: "Killer win streaks", summary: "Track each killer's win streak and show it as a card on stream.", href: `${FOG_SITE}/streak`, external: true },
  { id: "festive", name: "Celebrations", summary: "Victory animations for holidays, GG moments and big plays.", href: `${FOG_SITE}/festive`, external: true },
  { id: "voice", name: "Voice commands", summary: "Change the map or fire reactions by talking to your stream.", href: `${FOG_SITE}/voice`, external: true },
  { id: "studio", name: "Overlay studio", summary: "Design your overlay layout in a visual editor, no code needed.", href: `${FOG_SITE}/studio`, external: true },
];

export const QUIZCAST_TOOL: FamilyTool = {
  id: "quizcast",
  name: "QuizCast",
  summary: "Run timed quizzes on stream and let chat guess along, with a question bank and an OBS overlay.",
  href: "/",
  external: false,
};
