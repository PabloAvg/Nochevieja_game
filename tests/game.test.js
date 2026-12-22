import test from "node:test";
import assert from "node:assert/strict";
import { missions } from "../site/missions.js";
import { questions } from "../site/questions.js";
import { challenges } from "../site/challenges.js";
import { COOLDOWN_MS, chooseMission, newGame, restoreGame, remainingTime, changeMission, completeMission, answerQuestion, nextAfterAnswer } from "../site/game.js";

const start = new Date(2026, 11, 1, 12).getTime();
const sample = [
  { id: "m0", kind: "mission", text: "Mission" },
  { id: "m1", kind: "mission", text: "Another mission" },
  { id: "q0", kind: "question", text: "Question", options: ["Correct", "Wrong 1", "Wrong 2", "Wrong 3"] }
];

test("the challenge bank has unique ids and four distinct options per question", () => {
  assert.ok(missions.length > 0 && missions.every(mission => /^m\d+$/.test(mission.id) && mission.text.trim()));
  assert.equal(new Set(missions.map(mission => mission.text)).size, missions.length);
  assert.ok(questions.length >= 54);
  assert.equal(new Set(challenges.map(item => item.id)).size, challenges.length);
  assert.ok(questions.every(item => /^q\d+$/.test(item.id) && item.text && item.emoji && item.color && item.options.length === 4 &&
    item.options.every(option => typeof option === "string" && option.trim()) && new Set(item.options).size === 4));
});

test("Pablo has personalized questions based on the provided family details", () => {
  const pabloQuestions = questions.filter(question => question.emoji === "🎲");
  assert.deepEqual(pabloQuestions.map(question => question.options[0]), ["Jaime", "De Ana y Gerardo", "Smeagol"]);
  assert.ok(pabloQuestions.every(question => question.text.includes("Pablo")));
});

test("the Garfes question identifies the family surnames", () => {
  const question = questions.find(item => item.text.includes("nombre Garfes"));
  assert.ok(question);
  assert.equal(question.options[0], "García y Fernandes");
});

test("selection only returns unseen challenges and reports exhaustion", () => {
  assert.equal(chooseMission(sample, [], () => 0.999), "q0");
  assert.equal(chooseMission(sample, ["m0", "q0"], () => 0), "m1");
  assert.equal(chooseMission(sample, ["m0", "m1", "q0"]), null);
  assert.throws(() => chooseMission([], []), RangeError);
});

test("manual changes are blocked for five minutes and survive serialization", () => {
  const initial = newGame(sample, () => 0);
  const changed = changeMission(initial, sample, start, () => 0);
  assert.equal(changed.mission, "m1");
  assert.equal(changed.nextChangeAt, start + COOLDOWN_MS);
  const restored = restoreGame(JSON.stringify(changed), sample);
  assert.equal(remainingTime(restored, start + 1), COOLDOWN_MS - 1);
  assert.strictEqual(changeMission(restored, sample, start + COOLDOWN_MS - 1), restored);
  assert.equal(changeMission(restored, sample, start + COOLDOWN_MS, () => 0).mission, "q0");
});

test("missions award 200 points and neither completed nor skipped challenges repeat", () => {
  let state = newGame(sample, () => 0);
  state = changeMission(state, sample, start, () => 0);
  state = restoreGame(JSON.stringify(state), sample);
  state = completeMission(state, sample, () => 0);
  assert.deepEqual(state.seen, ["m0", "m1", "q0"]);
  assert.equal(state.mission, "q0");
  assert.equal(state.score, 200);
  assert.strictEqual(changeMission(state, sample, start + COOLDOWN_MS), state);
  assert.strictEqual(completeMission(state, sample), state);
  state = answerQuestion(state, sample, 0);
  state = nextAfterAnswer(state, sample);
  assert.equal(state.mission, null);
  assert.equal(state.score, 300);
  assert.deepEqual(restoreGame(JSON.stringify(state), sample), state);
  assert.strictEqual(completeMission(state, sample), state);
  const reset = newGame(sample, () => 0);
  assert.deepEqual(reset.seen, ["m0"]);
  assert.equal(reset.score, 0);
  assert.equal(reset.nextChangeAt, 0);
});

test("each question scores once, preserves randomized choices and supports negative scores after reload", () => {
  const question = newGame(sample, () => 0.999);
  assert.equal(question.mission, "q0");
  assert.deepEqual([...question.order].sort(), [0, 1, 2, 3]);
  const wrong = answerQuestion(question, sample, 2);
  assert.equal(wrong.score, -100);
  assert.strictEqual(answerQuestion(wrong, sample, 0), wrong);
  assert.strictEqual(changeMission(wrong, sample, start), wrong);
  const restored = restoreGame(JSON.stringify(wrong), sample);
  assert.deepEqual(restored, wrong);
  assert.strictEqual(answerQuestion(restored, sample, 0), restored);
  assert.equal(answerQuestion(question, sample, 0).score, 100);
  assert.strictEqual(answerQuestion(question, sample, 4), question);
  assert.strictEqual(nextAfterAnswer(question, sample), question);
  assert.notEqual(nextAfterAnswer(restored, sample, () => 0).mission, "q0");
});

test("previously expired games can continue after 23:30 and across the new year", () => {
  const oldGame = { ...newGame(sample, () => 0), deadlineYear: 2026 };
  const restored = restoreGame(JSON.stringify(oldGame), sample);
  const midnight = new Date(2027, 0, 1).getTime();
  const changed = changeMission(restored, sample, midnight, () => 0);
  assert.equal(changed.mission, "m1");
  const completed = completeMission(changed, sample, () => 0);
  assert.equal(completed.score, 200);
  assert.equal(answerQuestion(completed, sample, 0).score, 300);
  assert.equal(nextAfterAnswer(answerQuestion(completed, sample, 0), sample).mission, null);
});

test("legacy games keep their score, current mission and seen history", () => {
  const legacy = { name: "Alex", score: 100, mission: 1, nextChangeAt: 12345 };
  assert.deepEqual(restoreGame(JSON.stringify(legacy), sample), {
    ...legacy, mission: "m1", seen: ["m1"], order: null, answer: null
  });
  const previous = { ...legacy, mission: 1, seen: [0, 1], deadlineYear: 2026 };
  assert.deepEqual(restoreGame(JSON.stringify(previous), sample).seen, ["m0", "m1"]);
  const exhausted = { ...previous, mission: null };
  const upgraded = restoreGame(JSON.stringify(exhausted), sample, () => 0);
  assert.equal(upgraded.mission, "q0");
  assert.equal(upgraded.score, 100);
});

test("removing or reordering challenges preserves the score, history and cooldown", () => {
  const saved = {
    name: "", score: 3100, mission: "m42", nextChangeAt: 12345,
    seen: ["m38", "m50", "m44", "q39", "m59", "q11", "m43", "q35", "m28", "m26",
      "m36", "q43", "m31", "q22", "m34", "m3", "m7", "q24", "q0", "q5", "q50",
      "m58", "m21", "q49", "m35", "m23", "q46", "q6", "m42"],
    order: null, answer: null
  };
  const reordered = [...challenges].reverse();
  const restored = restoreGame(JSON.stringify(saved), reordered, () => 0);
  assert.equal(restored.score, 3100);
  assert.equal(restored.nextChangeAt, 12345);
  assert.deepEqual(restored.seen.slice(0, -1), saved.seen);
  assert.ok(!saved.seen.includes(restored.mission));
  assert.deepEqual(restoreGame(JSON.stringify(restored), challenges), restored);
  for (const id of ["m38", "m50", "m43", "m26", "m31", "m34", "m3", "m7", "m58", "m35", "m23"]) {
    assert.ok(challenges.some(item => item.id === id));
    assert.ok(restored.seen.includes(id));
  }
  assert.equal(challenges.find(item => item.id === "m38").text, "Haz un cumplido al equipo de cocina o a quien haya preparado algo.");
});

test("removed challenges retain their history without blocking remaining challenges", () => {
  const saved = { name: "", score: -100, mission: "q0", nextChangeAt: 10,
    seen: ["m0", "m99", "q0"], order: [3, 0, 1, 2], answer: 2 };
  const restored = restoreGame(JSON.stringify(saved), sample);
  assert.deepEqual(restored, saved);
  const afterAnswer = nextAfterAnswer(restored, sample, () => 0);
  assert.equal(afterAnswer.mission, "m1");
  assert.equal(afterAnswer.score, -100);
  assert.strictEqual(changeMission(afterAnswer, sample, 100), afterAnswer);
  const removedQuestion = restoreGame(JSON.stringify(saved), sample.filter(item => item.id !== "q0"), () => 0);
  assert.equal(removedQuestion.mission, "m1");
  assert.equal(removedQuestion.score, -100);
  assert.equal(removedQuestion.answer, null);
  assert.deepEqual(removedQuestion.seen, ["m0", "m99", "q0", "m1"]);
  const exhausted = restoreGame(JSON.stringify(saved), sample.filter(item => item.id === "m0"), () => 0);
  assert.equal(exhausted.mission, null);
  assert.equal(exhausted.score, -100);
  assert.deepEqual(restoreGame(JSON.stringify(exhausted), sample, () => 0).seen, ["m0", "m99", "q0", "m1"]);
});

test("invalid saved games are reported rather than silently overwritten", () => {
  const valid = newGame(sample, () => 0);
  for (const raw of ["{", "null", "{}", JSON.stringify({ ...valid, seen: ["m0", "m0"] }),
    JSON.stringify({ ...valid, mission: "q999" }), JSON.stringify({ ...valid, seen: ["invalid"] }),
    JSON.stringify({ ...valid, seen: "m0" })]) {
    assert.throws(() => restoreGame(raw, sample), /Invalid saved game/);
  }
  assert.throws(() => completeMission({ ...valid, score: Number.MAX_SAFE_INTEGER }, sample), RangeError);
});
