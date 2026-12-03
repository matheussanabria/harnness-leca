// @ts-check
// EP-30.06 (marco 1): the whole chain for a real 35 s video, from the agent tools to a 1080x1920 MP4, with an automatic
// check. Skipped without Chrome or Edge. Set HARNESS_VIDEO_OUT to a folder to keep the MP4 and the sample frames.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createProjectFixture } = require("./helpers/project-fixture");
const { FIRST_VIDEO, FIRST_VIDEO_LINES } = require("./helpers/first-video");
const { executeAtelierTool } = require("../ui/server/services/atelier-tools.service");
const { createAtelierAgentLoop } = require("../ui/server/services/atelier-agent-loop.service");
const { initPrototype } = require("../ui/server/services/prototype-storage.service");
const { runExport } = require("../ui/server/services/motion-export-run.service");

const fixture = createProjectFixture();
fixture.activate();
const PROTO = "primeiro-video";
const KEEP = process.env.HARNESS_VIDEO_OUT || "";
const outDir = path.join(fixture.dir, "design", "exports");
fs.mkdirSync(outDir, { recursive: true });

/** @type {import("node:http").Server} */ let server;
let port = 0;
test.before(async () => {
  server = require("../ui/server").createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(undefined)));
  port = /** @type {any} */ (server.address()).port;
});
test.after(async () => {
  server.closeAllConnections?.();
  await new Promise((resolve) => server.close(() => resolve(undefined)));
  fixture.cleanup();
});

async function hasBrowser() {
  try { const { browser } = await require("../tools/atelier-pilot/lib/browser").launchBrowser(); await browser.close(); return true; } catch { return false; }
}
const renderUrl = () => `http://127.0.0.1:${port}/api/project/${fixture.slug}/design/prototypes/${PROTO}/render/video`;
const run = (/** @type {string} */ name, /** @type {any} */ args) => executeAtelierTool(name, args, { projectDir: fixture.dir, protoId: PROTO, author: "agent" });

/** @type {any} */ let motion = null;
let totalMs = 0;

test("CP-26: the request becomes an approved script and then the scenes, and the player has the whole video", async () => {
  initPrototype(fixture.dir, PROTO, "Primeiro video");
  const asked = await run("video_scenes_propose", { title: FIRST_VIDEO.title, lines: FIRST_VIDEO_LINES });
  assert.equal(asked.yieldsControl, true);
  assert.equal((await run("video_scenes_write", { doc: FIRST_VIDEO })).ok, false, "not before the person approves");
  const loop = createAtelierAgentLoop({ projectDir: fixture.dir, protoId: PROTO, modelTurn: async () => ({ text: "ok" }) });
  await loop.run("aprovo");
  const written = await run("video_scenes_write", { doc: FIRST_VIDEO });
  assert.equal(written.ok, true, written.error);
  assert.equal(/** @type {any} */ (written.result).scenes, 8);
  motion = JSON.parse(fs.readFileSync(path.join(fixture.dir, "design", "prototypes", PROTO, "screens", "video.motion.json"), "utf8"));
  totalMs = FIRST_VIDEO.scenes.reduce((n, s) => n + s.dur, 0);
  assert.equal(totalMs, 35000);
  assert.equal(motion.duration, totalMs);
  assert.deepEqual(motion.size, { w: 1080, h: 1920 });
});

test("CP-27 and CP-28: the MP4 is 1080x1920 with the timeline duration, and a frame per scene has the scene text", async (t) => {
  if (!(await hasBrowser())) return t.skip("no Chrome or Edge available");
  const started = Date.now();
  const result = await runExport({ renderUrl: renderUrl(), port, doc: motion, format: "mp4", fps: 30, scale: 1, outFile: path.join(outDir, "primeiro-video.mp4") });
  const seconds = (Date.now() - started) / 1000;
  const bytes = fs.readFileSync(result.file);
  assert.equal(bytes.subarray(4, 8).toString("latin1"), "ftyp");
  const { Input, BufferSource, ALL_FORMATS } = require("mediabunny");
  const input = new Input({ source: new BufferSource(bytes), formats: ALL_FORMATS });
  const track = await input.getPrimaryVideoTrack();
  assert.deepEqual([track?.displayWidth, track?.displayHeight], [1080, 1920]);
  const duration = await input.computeDuration();
  assert.ok(Math.abs(duration - totalMs / 1000) <= 1 / 30 + 0.001, `duration ${duration}`);
  assert.equal(result.frames, 1050);

  // One sample per scene, taken from the same render the export uses: not blank and showing the scene text.
  const { browser } = await require("../tools/atelier-pilot/lib/browser").launchBrowser();
  const samples = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
    await page.goto(renderUrl(), { waitUntil: "load" });
    await page.evaluate(() => /** @type {any} */ (window).__harnessMotion.ready);
    const origin = await page.evaluate(() => { const r = document.querySelector("[data-pid=vroot]").getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; });
    assert.deepEqual(origin, [0, 0, 1080, 1920], "the frame fills the viewport with no margin");
    let start = 0;
    for (const scene of FIRST_VIDEO.scenes) {
      const mid = start + scene.dur - 300; // late in the scene, when its blocks have all arrived
      await page.evaluate((ms) => /** @type {any} */ (window).__harnessMotion.seek(ms), mid);
      const png = await page.screenshot({ type: "png", animations: "allow" });
      const text = await page.evaluate(() => {
        const live = [...document.querySelectorAll("[data-pid]")].find((el) => /^sc\d+$/.test(el.getAttribute("data-pid") || "") && getComputedStyle(el).opacity === "1");
        return live ? /** @type {HTMLElement} */ (live).textContent || "" : "";
      });
      const squashed = text.replace(/\s+/g, "").toLowerCase();
      const first = /** @type {any} */ (scene.blocks.find((b) => b.type === "kinetic-caption")?.props?.text || scene.blocks[0].props.title || scene.blocks[0].props.keyword).toLowerCase();
      assert.ok(png.length > 8000, `scene ${scene.id}: the frame looks blank (${png.length} bytes)`);
      assert.ok(squashed.includes(first.replace(/\?$/, "").replace(/\s+/g, "")),`scene ${scene.id}: text "${first}" not found in "${squashed}"`);
      samples.push({ scene: scene.id, atMs: mid, pngBytes: png.length });
      if (KEEP) { fs.mkdirSync(KEEP, { recursive: true }); fs.writeFileSync(path.join(KEEP, `${String(samples.length).padStart(2, "0")}-${scene.id}.png`), png); }
      start += scene.dur;
    }
  } finally { await browser.close(); }
  assert.equal(samples.length, 8);
  if (KEEP) {
    fs.copyFileSync(result.file, path.join(KEEP, "primeiro-video.mp4"));
    fs.writeFileSync(path.join(KEEP, "resultado.json"), JSON.stringify({ exportSeconds: seconds, frames: result.frames, bytes: result.bytes, duration, width: result.width, height: result.height, samples }, null, 2));
  }
});
