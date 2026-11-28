// @ts-check
// Chat stays light while an answer streams (docs/features/chat-stream-performance/02-bdd.feature).
import test from "node:test";
import assert from "node:assert/strict";

const { createRenderScheduler } = await import("../ui/public/js/modules/chat-render-scheduler.js");
const { createMarkdownCache } = await import("../ui/public/js/modules/chat-md-cache.js");
const { consumeChatStream, isStreamStale, STALE_AFTER_MS } = await import("../ui/public/js/modules/chat-stream-resume.js");
const { markChatStreaming } = await import("../ui/public/js/modules/chat-streaming-marker.js");
const { unsavedChanges, UNSAVED_CHANGES_ERROR } = await import("../ui/public/js/shared/unsaved-changes.js");

/** Fake animation frames: callbacks wait until `frame()` runs them. */
function fakeFrames() {
  let next = 1;
  /** @type {Map<number, () => void>} */
  const queue = new Map();
  return {
    raf: (/** @type {() => void} */ cb) => { queue.set(next, cb); return next++; },
    caf: (/** @type {number} */ id) => { queue.delete(id); },
    frame() { const cbs = [...queue.values()]; queue.clear(); cbs.forEach((cb) => cb()); },
    get queued() { return queue.size; },
  };
}

test("CP-01: many chunks before the next frame cause a single redraw", () => {
  const frames = fakeFrames();
  let renders = 0;
  const s = createRenderScheduler(() => { renders += 1; }, { raf: frames.raf, caf: frames.caf, isHidden: () => false });
  for (let i = 0; i < 50; i += 1) s.schedule();
  assert.equal(renders, 0, "nothing is drawn between frames");
  assert.equal(frames.queued, 1);
  frames.frame();
  assert.equal(renders, 1);
  s.schedule();
  frames.frame();
  assert.equal(renders, 2, "the next chunk after the frame schedules again");
});

test("CP-02: a hidden tab does no redraw and redraws once when it returns", () => {
  const frames = fakeFrames();
  let hidden = true;
  let renders = 0;
  const s = createRenderScheduler(() => { renders += 1; }, { raf: frames.raf, caf: frames.caf, isHidden: () => hidden });
  for (let i = 0; i < 20; i += 1) s.schedule();
  assert.equal(frames.queued, 0, "no frame is requested while hidden");
  frames.frame();
  assert.equal(renders, 0);
  s.onVisible();
  assert.equal(frames.queued, 0, "still hidden: nothing to do");
  hidden = false;
  s.onVisible();
  frames.frame();
  assert.equal(renders, 1, "one redraw with the latest state");
  s.onVisible();
  assert.equal(frames.queued, 0, "nothing changed since: no extra redraw");
});

test("CP-03: the end of the answer cancels the pending redraw", () => {
  const frames = fakeFrames();
  let renders = 0;
  const s = createRenderScheduler(() => { renders += 1; }, { raf: frames.raf, caf: frames.caf, isHidden: () => false });
  s.schedule();
  s.cancel();
  frames.frame();
  assert.equal(renders, 0);
  assert.equal(s.pending, false);
  s.schedule();
  assert.equal(frames.queued, 1, "scheduling works again after a cancel");
});

test("CP-04: finished turns are converted once; the streaming text is never cached", () => {
  let calls = 0;
  const cached = createMarkdownCache((t) => { calls += 1; return `<p>${t}</p>`; });
  for (let i = 0; i < 5; i += 1) cached("turn one");
  assert.equal(calls, 1, "finished turn rendered once");
  cached("partial", { streaming: true });
  cached("partial", { streaming: true });
  assert.equal(calls, 3, "streaming text is rendered every time");
  cached("partial");
  assert.equal(calls, 4, "the partial text was not stored");
  assert.equal(cached("turn one"), "<p>turn one</p>");
  const small = createMarkdownCache((t) => t, 2);
  small("a"); small("b"); small("c");
  let again = 0;
  const probe = createMarkdownCache((t) => { again += 1; return t; }, 2);
  probe("a"); probe("b"); probe("c"); probe("a");
  assert.equal(again, 4, "least recently used entries leave when the limit is reached");
});

test("CP-05: a healthy stream is not reattached when the tab returns", () => {
  const now = 1_000_000;
  assert.equal(isStreamStale({ now, lastChunkAt: now - 3000 }), false);
  assert.equal(isStreamStale({ now, lastChunkAt: now - STALE_AFTER_MS }), false, "the limit itself is still healthy");
});

/** @param {string[]} events SSE data payloads */
const sse = (events) => new TextEncoder().encode(events.map((e) => `data: ${e}\n`).join(""));

function fakeDocument(hidden) {
  /** @type {Record<string, Array<() => void>>} */
  const listeners = {};
  return {
    hidden,
    addEventListener: (/** @type {string} */ type, /** @type {() => void} */ cb) => { (listeners[type] ||= []).push(cb); },
    removeEventListener: (/** @type {string} */ type, /** @type {() => void} */ cb) => { listeners[type] = (listeners[type] || []).filter((x) => x !== cb); },
    fire(/** @type {string} */ type) { (listeners[type] || []).slice().forEach((cb) => cb()); },
  };
}

test("CP-06: a stalled stream reattaches right away when the tab returns, without backoff", async () => {
  const realNow = Date.now;
  const realFetch = globalThis.fetch;
  const doc = fakeDocument(true);
  globalThis.document = /** @type {any} */ (doc);
  let clock = realNow();
  Date.now = () => clock;
  /** @type {string[]} */
  const attached = [];
  globalThis.fetch = /** @type {any} */ (async (/** @type {string} */ url) => {
    attached.push(String(url));
    return { ok: true, status: 200, body: new ReadableStream({ start(c) { c.enqueue(sse(['{"type":"done","seq":1}'])); c.close(); } }) };
  });
  try {
    const hanging = { body: new ReadableStream({ start(c) { c.enqueue(sse(['{"type":"run","runId":"r1","seq":0}'])); } }) };
    const events = [];
    const started = realNow();
    const run = consumeChatStream({ response: /** @type {any} */ (hanging), signal: new AbortController().signal, onEvent: (e) => events.push(e) });
    await new Promise((r) => setTimeout(r, 20));
    clock += STALE_AFTER_MS + 5000;
    doc.hidden = false;
    doc.fire("visibilitychange");
    await run;
    assert.ok(realNow() - started < 600, `reattached without the 800 ms backoff (took ${realNow() - started} ms)`);
    assert.deepEqual(attached, ["/api/chat/attach?runId=r1&from=1"]);
    assert.deepEqual(events.map((e) => e.type), ["done"]);
  } finally {
    Date.now = realNow;
    globalThis.fetch = realFetch;
    delete globalThis.document;
  }
});

test("CP-07: with the tab hidden the reattach does not wait for it to become visible", async () => {
  const realFetch = globalThis.fetch;
  const doc = fakeDocument(true);
  globalThis.document = /** @type {any} */ (doc);
  let attaches = 0;
  globalThis.fetch = /** @type {any} */ (async () => {
    attaches += 1;
    return { ok: true, status: 200, body: new ReadableStream({ start(c) { c.enqueue(sse(['{"type":"text","text":"ok","seq":1}', '{"type":"done","seq":2}'])); c.close(); } }) };
  });
  try {
    const dropped = { body: new ReadableStream({ start(c) { c.enqueue(sse(['{"type":"run","runId":"r2","seq":0}'])); c.close(); } }) };
    const events = [];
    const attempts = [];
    await consumeChatStream({
      response: /** @type {any} */ (dropped),
      signal: new AbortController().signal,
      onEvent: (e) => events.push(e),
      onReattach: (n) => attempts.push(n),
    });
    assert.equal(doc.hidden, true, "the tab never became visible");
    assert.equal(attaches, 1);
    assert.deepEqual(attempts, [1]);
    assert.deepEqual(events.map((e) => e.type), ["text", "done"]);
  } finally {
    globalThis.fetch = realFetch;
    delete globalThis.document;
  }
});

test("CP-08: switching project asks while the chat of that project streams, and is free afterwards", () => {
  const release = markChatStreaming("p", "a.md");
  assert.throws(() => unsavedChanges.assertCanTransition({ projectSlug: "p" }), (err) => err.code === UNSAVED_CHANGES_ERROR);
  assert.doesNotThrow(() => unsavedChanges.assertCanTransition({ projectSlug: "q" }), "another project is not blocked");
  release();
  assert.doesNotThrow(() => unsavedChanges.assertCanTransition({ projectSlug: "p" }));
  const first = markChatStreaming("p", null);
  const second = markChatStreaming("p", "b.md");
  first();
  assert.throws(() => unsavedChanges.assertCanTransition({ projectSlug: "p" }), "two chats streaming: one release keeps the block");
  second();
  assert.equal(unsavedChanges.hasChanges({ projectSlug: "p" }), false);
});
