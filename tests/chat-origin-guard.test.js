// @ts-check
// Context isolation while an answer streams (docs/features/chat-context-isolation/02-bdd.feature).
import test from "node:test";
import assert from "node:assert/strict";

const store = new Map();
globalThis.localStorage = /** @type {any} */ ({
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
});

const { state } = await import("../ui/public/js/shared/state.js");
const { cs } = await import("../ui/public/js/modules/chat-store.js");
const { setChatStreaming, resetChatExecution } = await import("../ui/public/js/modules/chat-execution-store.js");
const { chatSwapBlocked, isChatOrigin, CHAT_SWAP_BLOCKED_MESSAGE } = await import("../ui/public/js/modules/chat-origin-guard.js");

test.beforeEach(() => {
  store.clear();
  state.P = /** @type {any} */ ({ slug: "p" });
  cs.currentChatFile = "a.md";
  resetChatExecution("p", "a.md");
  resetChatExecution("p", null);
});

test("CP-01: swapping is blocked and warned while the chat on screen streams", () => {
  setChatStreaming("p", "a.md", true, "claude");
  const warnings = [];
  assert.equal(chatSwapBlocked((m) => warnings.push(m)), true);
  assert.deepEqual(warnings, [CHAT_SWAP_BLOCKED_MESSAGE]);
});

test("CP-02: swapping is free when the chat on screen is idle, even if another chat streams", () => {
  setChatStreaming("p", "outra.md", true, "claude");
  const warnings = [];
  assert.equal(chatSwapBlocked((m) => warnings.push(m)), false);
  assert.deepEqual(warnings, []);
  resetChatExecution("p", "outra.md");
});

test("CP-03: finishing is skipped when the screen shows another project or another chat", () => {
  assert.equal(isChatOrigin("p", "a.md"), true);
  cs.currentChatFile = "b.md";
  assert.equal(isChatOrigin("p", "a.md"), false, "other conversation");
  cs.currentChatFile = "a.md";
  state.P = /** @type {any} */ ({ slug: "q" });
  assert.equal(isChatOrigin("p", "a.md"), false, "other project");
  state.P = null;
  assert.equal(isChatOrigin("p", "a.md"), false, "no project");
});

test("CP-04: a new chat without a file stays the origin whether it is null, empty or undefined", () => {
  for (const empty of [null, "", undefined]) {
    cs.currentChatFile = /** @type {any} */ (empty);
    assert.equal(isChatOrigin("p", null), true);
    assert.equal(isChatOrigin("p", ""), true);
  }
});
