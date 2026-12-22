import test from "node:test";
import assert from "node:assert/strict";
import { challenges } from "../site/challenges.js";
import { STORAGE_KEY, newGame } from "../site/game.js";

test("the interface celebrates successes only once and keeps existing game behavior", async () => {
  const ids = [
    "score", "mission", "mission-card", "challenge-type", "instruction", "answers", "answer-feedback",
    "next", "change", "complete", "cooldown", "storage-warning",
    "reset", "reset-dialog", "reset-form", "reset-confirmation", "confirm-reset", "cancel-reset",
    "celebration", "celebration-title", "celebration-message", "celebration-points", "close-celebration"
  ];
  const makeElement = () => ({
    textContent: "", value: "", disabled: false, hidden: false, open: false, handlers: {}, children: [],
    style: { setProperty() {} }, classList: { add() {} },
    addEventListener(type, handler) { this.handlers[type] = handler; },
    showModal() { this.open = true; },
    close() { this.open = false; },
    focus() {},
    dispatch(type) { this.handlers[type]({ preventDefault() {} }); },
    replaceChildren() { this.children = []; },
    append(child) { this.children.push(child); },
    querySelectorAll() { return this.children; }
  });
  const elements = Object.fromEntries(ids.map(id => [id, makeElement()]));
  elements["reset-form"].reset = () => { elements["reset-confirmation"].value = ""; };

  let now = new Date(2026, 11, 31, 23, 29).getTime();
  let interval;
  const originalNow = Date.now;
  const originalInterval = globalThis.setInterval;
  const originalRandom = Math.random;
  const initial = newGame(challenges, () => 0.999);
  const storage = new Map([[STORAGE_KEY, JSON.stringify(initial)]]);
  globalThis.document = {
    querySelector(selector) { return elements[selector.slice(1)]; },
    createElement() { return makeElement(); },
    addEventListener() {}
  };
  globalThis.localStorage = {
    getItem(key) { return storage.get(key) ?? null; },
    setItem(key, value) { storage.set(key, value); }
  };
  globalThis.setInterval = callback => { interval = callback; };
  Date.now = () => now;
  Math.random = () => 0;

  try {
    await import("../site/app.js");
    assert.equal(elements.answers.children.length, 4);
    const wrongPosition = initial.order.findIndex(index => index !== 0);
    elements.answers.children[wrongPosition].dispatch("click");
    assert.equal(elements.score.textContent, "-100");
    assert.equal(elements.celebration.open, false);
    assert.match(elements["answer-feedback"].textContent, /respuesta correcta/);
    assert.ok(elements.answers.children.every(button => button.disabled));
    assert.equal(JSON.parse(storage.get(STORAGE_KEY)).score, -100);
    elements.answers.children[0].dispatch("click");
    assert.equal(elements.score.textContent, "-100");
    elements.next.dispatch("click");
    assert.equal(JSON.parse(storage.get(STORAGE_KEY)).seen.length, 2);

    elements.reset.dispatch("click");
    elements["reset-confirmation"].value = "reiniciar";
    elements["reset-confirmation"].dispatch("input");
    assert.equal(elements["confirm-reset"].disabled, true);
    elements["reset-form"].dispatch("submit");
    assert.equal(elements.score.textContent, "-100");
    elements["reset-confirmation"].value = "REINICIAR";
    elements["reset-confirmation"].dispatch("input");
    assert.equal(elements["confirm-reset"].disabled, false);
    elements["reset-form"].dispatch("submit");
    assert.equal(elements["reset-dialog"].open, false);
    assert.equal(elements.score.textContent, "0");
    elements.complete.dispatch("click");
    assert.equal(elements.score.textContent, "200");
    assert.equal(elements.celebration.open, true);
    assert.equal(elements["celebration-points"].textContent, "+200");
    assert.equal(elements["celebration-title"].textContent, "¡Misión cumplida!");
    elements["close-celebration"].dispatch("click");
    now = new Date(2026, 11, 31, 23, 30).getTime();
    interval();
    assert.equal(elements.complete.disabled, false);
    elements.complete.dispatch("click");
    assert.equal(elements.score.textContent, "400");
    elements["close-celebration"].dispatch("click");
    now = new Date(2027, 0, 1).getTime();
    interval();
    assert.equal(elements.complete.disabled, false);
    elements.complete.dispatch("click");
    assert.equal(elements.score.textContent, "600");
    elements["close-celebration"].dispatch("click");

    storage.set(STORAGE_KEY, JSON.stringify(initial));
    await import("../site/app.js?correct-test");
    const correctPosition = initial.order.indexOf(0);
    elements.answers.children[correctPosition].dispatch("click");
    assert.equal(elements.score.textContent, "100");
    assert.equal(elements.celebration.open, true);
    assert.equal(elements["celebration-points"].textContent, "+100");
    assert.equal(elements["celebration-title"].textContent, "¡Respuesta correcta!");
    elements["close-celebration"].dispatch("click");
    elements.answers.children[correctPosition].dispatch("click");
    assert.equal(elements.celebration.open, false);
    assert.equal(elements.score.textContent, "100");
    await import("../site/app.js?restored-test");
    assert.equal(elements.celebration.open, false);
    assert.equal(elements.score.textContent, "100");
    assert.match(elements["answer-feedback"].textContent, /¡Correcto!/);

    const saved = { name: "", score: 3100, mission: "m42", nextChangeAt: 0,
      seen: ["m38", "m42", "q0"], order: null, answer: null };
    storage.set(STORAGE_KEY, JSON.stringify(saved));
    await import("../site/app.js?removed-mission-test");
    const recovered = JSON.parse(storage.get(STORAGE_KEY));
    assert.equal(elements.score.textContent, "3100");
    assert.equal(recovered.score, 3100);
    assert.deepEqual(recovered.seen.slice(0, 3), saved.seen);
    assert.notEqual(recovered.mission, "m42");
    await import("../site/app.js?removed-mission-reload-test");
    assert.equal(elements.score.textContent, "3100");
    assert.deepEqual(JSON.parse(storage.get(STORAGE_KEY)), recovered);
  } finally {
    Date.now = originalNow;
    Math.random = originalRandom;
    globalThis.setInterval = originalInterval;
    delete globalThis.document;
    delete globalThis.localStorage;
  }
});
