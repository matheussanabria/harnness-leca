// @ts-check
// Game profile category on a clip suggestion (video-intelligence pilot, GTA VI).
const test = require("node:test");
const assert = require("node:assert/strict");
const { validateClips } = require("../ui/server/services/video-clips.service");

/** @param {Record<string, unknown>} extra */
const doc = (extra) => ({
  schema: "video-clips@1", source: null, rev: 0,
  items: [{ id: "g1", origin: "suggested", state: "pending", startMs: 0, endMs: 30000, target: "reels", title: "t",
    suggestion: { hook: "h", reason: "r", score: 5, engine: "e", model: "m", ...extra } }],
});

test("category is kept when it is text up to 80 characters", () => {
  const out = validateClips(doc({ category: "3.7 Missoes e narrativa" }), { durationMs: 60000 });
  assert.equal(out.items[0].suggestion?.category, "3.7 Missoes e narrativa");
});

test("category is optional", () => {
  const out = validateClips(doc({}), { durationMs: 60000 });
  assert.equal(out.items[0].suggestion?.category, undefined);
});

test("category over 80 characters or not text is refused", () => {
  assert.throws(() => validateClips(doc({ category: "x".repeat(81) }), { durationMs: 60000 }), /category/);
  assert.throws(() => validateClips(doc({ category: 7 }), { durationMs: 60000 }), /category/);
});
