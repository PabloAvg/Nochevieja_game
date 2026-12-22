import { missions } from "./missions.js";
import { questions } from "./questions.js";

export const challenges = [
  ...missions.map(mission => ({ ...mission, kind: "mission" })),
  ...questions
];
