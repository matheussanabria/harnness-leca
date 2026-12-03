// @ts-check
"use strict";
/**
 * F3a acceptance demo (EP-30.17): the 20 s benchmark written as video-scenes@2 goes through the real chain of the first
 * video (tests/video-scenes-first-video.test.js): script proposed by the agent tool, approved by the person reply,
 * scenes written and compiled by the store, the Atelier render route, the production export. Saves one PNG per scene
 * (same instants as the prototype), the MP4 and the metrics (tracks, bytes, freezedetect) in
 * docs/features/video-do-zero/motion-2/f3a/.
 *
 *   node tools/video-spike/f3a-render.js          PNGs, MP4 and metrics (about 4 minutes)
 *   node tools/video-spike/f3a-render.js --png    only the PNGs (fast iteration)
 */
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { createProjectFixture } = require("../../tests/helpers/project-fixture");
const { BENCHMARK_LINES, benchmarkScenes } = require("../../tests/helpers/benchmark-v2");

const OUT = path.resolve(__dirname, "..", "..", "docs", "features", "video-do-zero", "motion-2", "f3a");
const PROTO = "benchmark-f3a";
/** Most expressive instant of each scene (ms), the same as the prototype PNGs. */
const SHOTS = [["01-gancho", 2450], ["02-pedido", 5900], ["03-roteiro", 10500], ["04-aprovacao", 14900], ["05-chamada", 19400]];

/** @param {string} mp4 @param {number} durationMs */
function freeze(mp4, durationMs) {
  let log = "";
  try { log = execFileSync("ffmpeg", ["-hide_banner", "-i", mp4, "-vf", "freezedetect=n=-60dB:d=0.3", "-map", "0:v:0", "-f", "null", "-"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }); } catch (err) {
    const e = /** @type {any} */ (err);
    if (!e || typeof e.stderr !== "string") return null;
    log = e.stderr;
  }
  const spans = [...log.matchAll(/freeze_duration: ([\d.]+)/g)].map((m) => Number(m[1]));
  const total = spans.reduce((a, b) => a + b, 0);
  return { spans: spans.length, frozenS: +total.toFixed(2), frozenPct: +((total * 100000) / durationMs).toFixed(1), longestS: spans.length ? Math.max(...spans) : 0 };
}

async function main() {
  const onlyPng = process.argv.includes("--png");
  const fixture = createProjectFixture();
  fixture.activate();
  const { executeAtelierTool } = require("../../ui/server/services/atelier-tools.service");
  const { initPrototype } = require("../../ui/server/services/prototype-storage.service");
  const { approveFromReply, readScript } = require("../../ui/server/services/video-script.service");
  const { runExport } = require("../../ui/server/services/motion-export-run.service");
  const { launchBrowser } = require("../atelier-pilot/lib/browser");
  const server = require("../../ui/server").createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(undefined)));
  const port = /** @type {any} */ (server.address()).port;
  const run = (/** @type {string} */ name, /** @type {any} */ args) => executeAtelierTool(name, args, { projectDir: fixture.dir, protoId: PROTO, author: "agent" });
  try {
    initPrototype(fixture.dir, PROTO, "Benchmark F3a");
    const asked = await run("video_scenes_propose", { title: "Vídeo de 20 segundos com o Harness", lines: BENCHMARK_LINES });
    if (!asked.ok) throw new Error(asked.error);
    if (!approveFromReply(fixture.dir, PROTO, "aprovo")) throw new Error("the script was not approved");
    const doc = benchmarkScenes(readScript(fixture.dir, PROTO).hash);
    const written = await run("video_scenes_write", { doc });
    if (!written.ok) throw new Error(written.error);
    const result = /** @type {any} */ (written.result);
    const motionFile = path.join(fixture.dir, "design", "prototypes", PROTO, "screens", "video.motion.json");
    const stored = fs.readFileSync(motionFile, "utf8");
    const motion = JSON.parse(stored);
    const keys = motion.tracks.reduce((/** @type {number} */ n, /** @type {any} */ t) => n + t.keys.length, 0);
    const stats = { tracks: motion.tracks.length, keys, storedBytes: Buffer.byteLength(stored), duration: motion.duration, warnings: result.warnings || [] };
    console.log(JSON.stringify(stats));
    fs.mkdirSync(OUT, { recursive: true });
    fs.writeFileSync(path.join(OUT, "benchmark.scenes.json"), JSON.stringify(doc, null, 2) + "\n");
    fs.writeFileSync(path.join(OUT, "benchmark.motion.json"), stored);

    const renderUrl = `http://127.0.0.1:${port}/api/project/${fixture.slug}/design/prototypes/${PROTO}/render/video`;
    const { browser } = await launchBrowser();
    try {
      const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
      await page.goto(renderUrl, { waitUntil: "load" });
      await page.evaluate(() => /** @type {any} */ (window).__harnessMotion.ready);
      await page.evaluate(() => document.fonts.ready);
      const extra = process.env.F3A_SHOTS ? process.env.F3A_SHOTS.split(",").map((ms) => [`t-${ms}`, Number(ms)]) : [];
      for (const [name, ms] of [...SHOTS, ...extra]) {
        await page.evaluate((t) => /** @type {any} */ (window).__harnessMotion.seek(t), ms);
        const dir = String(name).startsWith("t-") ? require("os").tmpdir() : OUT;
        fs.writeFileSync(path.join(dir, `${name}.png`), await page.screenshot({ type: "png", animations: "allow" }));
      }
    } finally { await browser.close(); }
    if (onlyPng) return;
    const started = Date.now();
    const outFile = path.join(OUT, "benchmark-f3a.mp4");
    const exp = await runExport({ renderUrl, port, doc: motion, format: "mp4", fps: 30, scale: 1, outFile });
    const metrics = { ...stats, mp4: { frames: exp.frames, bytes: exp.bytes, width: exp.width, height: exp.height, exportSeconds: Math.round((Date.now() - started) / 1000) }, freezedetect: freeze(outFile, motion.duration), recipes: [...new Set(Object.keys(stats))] };
    delete metrics.recipes;
    fs.writeFileSync(path.join(OUT, "metrics.json"), JSON.stringify(metrics, null, 2) + "\n");
    console.log(JSON.stringify(metrics));
  } finally {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(() => resolve(undefined)));
    fixture.cleanup();
  }
}

main().catch((err) => { console.error(err); process.exit(1); });
