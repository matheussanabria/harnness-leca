// EP-31.02: the CAPTCHA and login checks must not hang on a frame the guard refused (a third-party map).
// Uses a fake page, so no browser is needed.
const test = require("node:test");
const assert = require("node:assert/strict");

const { watchChallenges } = require("../ui/server/services/browser/browser-challenge");

const NEVER = () => new Promise(() => {});

/** @param {{ url: string, count: () => Promise<number> }} spec */
function fakeFrame({ url, count }) {
  const locator = { filter: () => locator, count };
  return { url: () => url, isDetached: () => false, locator: () => locator };
}

/** @param {any[]} children @param {() => Promise<number>} mainCount */
function fakePage(children, mainCount) {
  const main = fakeFrame({ url: "https://loja.example/", count: mainCount });
  return {
    on: () => {},
    url: () => "https://loja.example/",
    mainFrame: () => main,
    frames: () => [main, ...children],
  };
}

test("CP-12: a frame with no document is skipped, so the check answers at once", async () => {
  const refused = fakeFrame({ url: "", count: NEVER });
  const watch = watchChallenges(fakePage([refused], async () => 0));
  const t0 = Date.now();
  assert.equal(await watch.blocking(), null);
  assert.ok(Date.now() - t0 < 1000, `took ${Date.now() - t0} ms`);
});

test("CP-12: a frame that never answers gives up as 'no CAPTCHA' instead of hanging", async () => {
  const watch = watchChallenges(fakePage([], NEVER));
  const t0 = Date.now();
  assert.equal(await watch.blocking(), null);
  assert.ok(Date.now() - t0 < 5000, `took ${Date.now() - t0} ms`);
});

test("CP-12: a CAPTCHA that is visible in the page still stops the job", async () => {
  const refused = fakeFrame({ url: "", count: NEVER });
  const watch = watchChallenges(fakePage([refused], async () => 1));
  const found = await watch.blocking();
  assert.equal(found && found.code, "captcha_detected");
});
