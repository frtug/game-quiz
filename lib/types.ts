import type { Difficulty, QuestionKind } from "./config";

// App shape for a quiz question.
export type Question = {
  id: string;
  game: string;
  mode: string;
  type: QuestionKind;
  answer: string;
  description: string;
  imageUrl: string;
  hints: string[];
  difficulty: Difficulty;
  ownerId?: string;
  status?: QuestionStatus; // undefined in demo mode (no approval there)
  reviewNote?: string;
};

export type QuestionStatus = "pending" | "approved" | "rejected";

export type QuestionInput = Omit<Question, "id" | "ownerId"> & { id?: string };

// What the OBS overlay shows. `answer` is only filled in once revealed.
export type OverlayState = {
  status: "idle" | "running" | "revealed" | "done";
  roundId: string; // changes every question; used to group chat guesses
  game: string;
  modeLabel: string;
  index: number;
  total: number;
  kind: QuestionKind | null;
  prompt: string;
  description: string;
  imageUrl: string;
  hints: string[]; // revealed hints only
  seconds: number;
  endAt: number; // epoch ms when the timer ends
  timedOut: boolean;
  // Sent from the start of the round, but only shown once revealed (or when the overlay's own timer ends).
  answer: string | null;
  person?: boolean; // the answer is somebody's name, so a first name counts
  answerImage?: string; // official picture of the answer, shown once revealed
  // false when the streamer has no chat connected: the overlay then shows the answer without a winner.
  chatEnabled?: boolean;
  updatedAt: number;
};

export type Guess = {
  id: string;
  ownerId: string;
  roundId: string;
  name: string;
  guess: string;
  correct: boolean;
  viewer?: string; // chat account ("twitch:123"), empty for the guess page
  coins?: number | null; // Auric coins won or lost, null until the question is scored
  createdAt: string;
};
