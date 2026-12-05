// @ts-check
// Gemini engine: AI Studio only, never agy, and its token counters reach the usage events.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const geminiEngine = require("../tools/lib/engines/gemini");
const catalog = require("../tools/lib/engines/catalog.json");
const { toApiUsageEvent } = require("../ui/server/services/usage-ingest/api-usage-event");

test("geminiEngine: depends only on the AI Studio key and never on agy", async () => {
  const st = await geminiEngine.status(catalog.gemini);
  assert.equal(st.available, st.hasKey);
  const source = fs.readFileSync(require.resolve("../tools/lib/engines/gemini"), "utf8");
  assert.doesNotMatch(source, /require\([^)]*antigravity|child_process/);
});

test("geminiEngine: returns the usage of the last SSE chunk", async (t) => {
  const saved = { key: process.env.GEMINI_API_KEY, fetch: global.fetch };
  t.after(() => {
    global.fetch = saved.fetch;
    if (saved.key === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = saved.key;
  });
  process.env.GEMINI_API_KEY = "test-key";
  const chunk = (o) => `data: ${JSON.stringify(o)}\n`;
  const body = chunk({ candidates: [{ content: { parts: [{ text: "oi" }] } }], usageMetadata: { promptTokenCount: 10 } })
    + chunk({ usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 4, thoughtsTokenCount: 2 } });
  global.fetch = async () => new Response(body);
  const done = await new Promise((resolve, reject) => {
    geminiEngine.stream(/** @type {any} */ ({ prompt: "oi", slug: "global", onChunk: () => {}, onDone: resolve, onError: reject }));
  });
  assert.equal(done.fullText, "oi");
  assert.deepEqual(done.usage.tokens, { input: 10, output: 4, cacheRead: null, cacheCreation: null, reasoning: 2 });
});

test("toApiUsageEvent: builds a priced usage.observed only for API engines", () => {
  const ctx = { engine: "gemini", runId: "r1", sessionKey: "s1", host: "h", at: "2026-12-05T00:00:00Z" };
  const usage = { model: "gemini-3.8-flash", tokens: { input: 1000000, output: 0, cacheRead: null, cacheCreation: null, reasoning: null } };
  const ev = toApiUsageEvent(usage, ctx);
  assert.equal(ev?.type, "usage.observed");
  assert.equal(ev?.payload.provider, "google");
  assert.ok(ev?.payload.cost.amount > 0);
  assert.equal(toApiUsageEvent(usage, { ...ctx, engine: "claude" }), null);
  assert.equal(toApiUsageEvent(null, ctx), null);
});
