export const COOLDOWN_MS = 5 * 60 * 1000;
export const POINTS_PER_MISSION = 200;
export const POINTS_PER_QUESTION = 100;
export const STORAGE_KEY = "ultima-mision-v1";

export function hasUnseenChallenges(challenges, seen) {
  return challenges.some(challenge => !seen.includes(challenge.id));
}

export function chooseMission(challenges, seen, random = Math.random) {
  if (!challenges.length) throw new RangeError("At least one challenge is required");
  const available = challenges.filter(challenge => !seen.includes(challenge.id));
  return available.length ? available[Math.floor(random() * available.length)].id : null;
}

function optionOrder(challenge, random) {
  if (!challenge || challenge.kind !== "question") return null;
  const order = [0, 1, 2, 3];
  for (let index = order.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [order[index], order[other]] = [order[other], order[index]];
  }
  return order;
}

function nextChallenge(state, challenges, random) {
  const mission = chooseMission(challenges, state.seen, random);
  return {
    ...state, mission, seen: mission === null ? state.seen : [...state.seen, mission],
    order: optionOrder(challenges.find(challenge => challenge.id === mission), random), answer: null
  };
}

export function newGame(challenges, random = Math.random) {
  return nextChallenge({
    name: "", score: 0, mission: null, nextChangeAt: 0,
    seen: [], order: null, answer: null
  }, challenges, random);
}

export function restoreGame(raw, challenges, random = Math.random) {
  if (raw === null) return newGame(challenges, random);
  let state;
  try {
    state = JSON.parse(raw);
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    throw new Error("Invalid saved game", { cause: error });
  }
  if (!state || typeof state !== "object" ||
      typeof state.name !== "string" || state.name.length > 40 ||
      !Number.isSafeInteger(state.score) || state.score % POINTS_PER_QUESTION !== 0 ||
      !Number.isSafeInteger(state.nextChangeAt) || state.nextChangeAt < 0) {
    throw new Error("Invalid saved game");
  }
  const legacy = state.seen === undefined;
  const migrateId = id => Number.isInteger(id) ? `m${id}` : id;
  const mission = migrateId(state.mission);
  const seen = (legacy ? [state.mission] : state.seen);
  if (!Array.isArray(seen)) throw new Error("Invalid saved game");
  const migratedSeen = seen.map(migrateId);
  const validId = id => typeof id === "string" && /^[mq](0|[1-9]\d*)$/.test(id);
  const challenge = challenges.find(item => item.id === mission);
  const order = state.order === undefined ? optionOrder(challenge, random) : state.order;
  const answer = state.answer === undefined ? null : state.answer;
  if (migratedSeen.length < 1 || migratedSeen.some(id => !validId(id)) ||
      new Set(migratedSeen).size !== migratedSeen.length ||
      !(mission === null || (validId(mission) && migratedSeen.includes(mission))) ||
      (mission?.startsWith("q")
        ? !Array.isArray(order) || order.length !== 4 || new Set(order).size !== 4 ||
          order.some(index => !Number.isInteger(index) || index < 0 || index > 3) ||
          !(answer === null || (Number.isInteger(answer) && answer >= 0 && answer <= 3))
        : order !== null || answer !== null)) {
    throw new Error("Invalid saved game");
  }
  const restored = { name: state.name, score: state.score, mission, nextChangeAt: state.nextChangeAt, seen: migratedSeen, order, answer };
  return (mission !== null && !challenge) || (mission === null && hasUnseenChallenges(challenges, migratedSeen))
    ? nextChallenge(restored, challenges, random) : restored;
}

export function remainingTime(state, now) {
  return Math.max(0, state.nextChangeAt - now);
}

export function changeMission(state, challenges, now, random = Math.random) {
  if (state.mission === null || state.answer !== null || remainingTime(state, now) > 0 ||
      !hasUnseenChallenges(challenges, state.seen)) return state;
  return { ...nextChallenge(state, challenges, random), nextChangeAt: now + COOLDOWN_MS };
}

export function completeMission(state, challenges, random = Math.random) {
  const challenge = challenges.find(item => item.id === state.mission);
  if (challenge?.kind !== "mission") return state;
  if (!Number.isSafeInteger(state.score + POINTS_PER_MISSION)) throw new RangeError("Score limit reached");
  return nextChallenge({ ...state, score: state.score + POINTS_PER_MISSION }, challenges, random);
}

export function answerQuestion(state, challenges, answer) {
  const challenge = challenges.find(item => item.id === state.mission);
  if (challenge?.kind !== "question" || state.answer !== null ||
      !Number.isInteger(answer) || answer < 0 || answer > 3) return state;
  const score = state.score + (answer === 0 ? POINTS_PER_QUESTION : -POINTS_PER_QUESTION);
  if (!Number.isSafeInteger(score)) throw new RangeError("Score limit reached");
  return { ...state, score, answer };
}

export function nextAfterAnswer(state, challenges, random = Math.random) {
  if (state.answer === null) return state;
  return nextChallenge(state, challenges, random);
}
