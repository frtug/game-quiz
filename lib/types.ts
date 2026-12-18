import type { Difficulty } from "./config";

// App shape for a quiz question.
export type Question = {
  id: string;
  game: string;
  type: string;
  answer: string;
  description: string;
  imageUrl: string;
  hints: string[];
  difficulty: Difficulty;
};

export type QuestionInput = Omit<Question, "id"> & { id?: string };
