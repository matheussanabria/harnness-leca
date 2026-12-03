// @ts-check
"use strict";
/**
 * F3b demo (EP-30.17): renders the 20 s benchmark written by the agent tools (video-scenes@2), runs the DOM lint (L8 to L13)
 * on the rendered page and saves the metrics and one PNG per scene at its moment of rest.
 *
 *   node tools/video-spike/f3b-lint.js <outDir>                 metrics.json (lint, recipes, budget) and the PNGs in outDir
 *   node tools/video-spike/f3b-lint.js <outDir> --mp4 <file>    also exports the MP4 through runExport with the lint (about
 *                                                               4 minutes) and adds the freezedetect numbers; the MP4 stays
 *                                                               where you put it (keep it out of the repository)
 */
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { createProjectFixture } = require("../../tests/helpers/project-fixture");
const { BENCHMARK_LINES, benchmarkScenes } = require("../../tests/helpers/benchmark-v2");

const PROTO = "benchmark-f3b";
/** Most expressive instant of each scene (ms), the same as the prototype and F3a PNGs. */
const SHOTS = [["01-gancho", 2450], ["02-pedido", 5900], ["03-roteiro", 10500], ["04-aprovacao", 14900], ["05-chamada", 19400]];
const HOLDS = ["parallax-bg", "grid-scroll", "camera-drift"];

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
  const mp4 = process.argv.includes("--mp4") ? path.resolve(process.argv[process.argv.indexOf("--mp4") + 1]) : "";
  const out = path.resolve(process.argv[2] || ".");
  fs.mkdirSync(out, { recursive: true });
  const fixture = createProjectFixture();
  fixture.activate();
  const { executeAtelierTool } = require("../../ui/server/services/atelier-tools.service");
  const { initPrototype } = require("../../ui/server/services/prototype-storage.service");
  const { approveFromReply, readScript, readScriptV2 } = require("../../ui/server/services/video-script.service");
  const { compileScenesV2 } = require("../../ui/server/services/video-scenes-compile-v2.service");
  const { openScreen } = require("../../ui/server/services/motion-export-capture.service");
  const { lintRenderedVideo } = require("../../ui/server/services/video-lint-dom-collect.service");
  const { runExport } = require("../../ui/server/services/motion-export-run.service");
  const { launchBrowser } = require("../atelier-pilot/lib/browser");
  const server = require("../../ui/server").createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(undefined)));
  const port = /** @type {any} */ (server.address()).port;
  const run = (/** @type {string} */ name, /** @type {any} */ args) => executeAtelierTool(name, args, { projectDir: fixture.dir, protoId: PROTO, author: "agent" });
  const renderUrl = `http://127.0.0.1:${port}/api/project/${fixture.slug}/design/prototypes/${PROTO}/render/video`;
  try {
    initPrototype(fixture.dir, PROTO, "Benchmark F3b");
    const asked = await run("video_scenes_propose", { title: "Vídeo de 20 segundos com o Harness", lines: BENCHMARK_LINES });
    if (!asked.ok) throw new Error(asked.error);
    if (!approveFromReply(fixture.dir, PROTO, "aprovo")) throw new Error("the script was not approved");
    const doc = benchmarkScenes(readScript(fixture.dir, PROTO).hash);
    const written = await run("video_scenes_write", { doc });
    if (!written.ok) throw new Error(written.error);
    const stored = fs.readFileSync(path.join(fixture.dir, "design", "prototypes", PROTO, "screens", "video.motion.json"), "utf8");
    const motion = JSON.parse(stored);
    let start = 0;
    const scenes = doc.scenes.map((/** @type {any} */ s) => { const x = { id: s.id, start, dur: s.dur }; start += s.dur; return x; });
    const compiled = /** @type {any} */ (compileScenesV2(doc, { script: readScriptV2(fixture.dir, PROTO) }));
    const recipes = Object.keys(compiled.stats.recipes).filter((r) => !HOLDS.includes(r));
    const { browser } = await launchBrowser();
    try {
      const screen = await openScreen(browser, { url: renderUrl, width: 1080, height: 1920, scale: 1 });
      const began = Date.now();
      const report = await lintRenderedVideo(screen, { scenes, size: motion.size });
      const lintMs = Date.now() - began;
      await screen.close();
      const keys = motion.tracks.reduce((/** @type {number} */ n, /** @type {any} */ t) => n + t.keys.length, 0);
      /** @type {any} */ let exported = null;
      if (mp4) {
        const startedAt = Date.now();
        const exp = await runExport({ renderUrl, port, doc: motion, format: "mp4", fps: 30, scale: 1, outFile: mp4, lint: { scenes, size: motion.size } });
        exported = { frames: exp.frames, bytes: exp.bytes, width: exp.width, height: exp.height, exportSeconds: Math.round((Date.now() - startedAt) / 1000), warnings: exp.warnings, freezedetect: freeze(mp4, motion.duration) };
      }
      const metrics = {
        tracks: motion.tracks.length, keys, storedBytes: Buffer.byteLength(stored), duration: motion.duration,
        distinctRecipes: recipes.length, recipes, primaries: doc.scenes.map((/** @type {any} */ s) => s.motion && s.motion.primary),
        compileWarnings: /** @type {any} */ (written.result).warnings || [], domLint: { lintMs, errors: report.errors, warnings: report.warnings },
        ...(exported ? { mp4: exported } : {}),
      };
      fs.writeFileSync(path.join(out, "metrics.json"), JSON.stringify(metrics, null, 2) + "\n");
      console.log(JSON.stringify({ tracks: metrics.tracks, keys, lintMs, errors: report.errors.length, warnings: report.warnings.length, distinctRecipes: recipes.length, mp4: exported }));
      const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
      await page.goto(renderUrl, { waitUntil: "load" });
      await page.evaluate(() => /** @type {any} */ (window).__harnessMotion.ready);
      for (const [name, ms] of SHOTS) {
        await page.evaluate((t) => /** @type {any} */ (window).__harnessMotion.seek(t), ms);
        fs.writeFileSync(path.join(out, `${name}.png`), await page.screenshot({ type: "png", animations: "allow" }));
      }
    } finally { await browser.close(); }
  } finally {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(() => resolve(undefined)));
    fixture.cleanup();
  }
}

main().catch((err) => { console.error(err); process.exit(1); });
