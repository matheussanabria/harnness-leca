// @ts-check
"use strict";
/**
 * Renders the F3 visual prototype (EP-30.17): builds the motion@1 timeline, validates it against the screen, writes
 * prototipo.motion.json, exports a 1080x1920 30 fps MP4 with the production export services, saves one PNG per scene
 * and measures frozen time with ffmpeg freezedetect (when ffmpeg is on PATH).
 *
 *   node tools/video-spike/proto-f3-render.js            all steps
 *   node tools/video-spike/proto-f3-render.js --png      only the PNGs (fast iteration)
 */
const fs = require("fs");
const path = require("path");
const http = require("http");
const { execFileSync } = require("child_process");
const { buildTimeline, SCENES } = require("./proto-f3-timeline");
const { validateMotion, extractPids } = require("../../ui/server/services/motion-schema.service");
const { scriptSafeJson, RUNTIME_FILE } = require("../../ui/server/services/motion-render.service");
const { runExport } = require("../../ui/server/services/motion-export-run.service");
const { openScreen } = require("../../ui/server/services/motion-export-capture.service");
const { launchBrowser } = require("../atelier-pilot/lib/browser");

const OUT = path.resolve(__dirname, "..", "..", "docs", "features", "video-do-zero", "motion-2", "prototipo");
const SCREEN = path.join(OUT, "prototipo.html");
/** Most expressive instant of each scene (ms), used for the PNGs. */
const SHOTS = [["01-gancho", 2450], ["02-pedido", 5900], ["03-roteiro", 10500], ["04-aprovacao", 14900], ["05-chamada", 19400]];

function compose(/** @type {string} */ html, /** @type {any} */ doc) {
  const runtime = fs.readFileSync(RUNTIME_FILE, "utf8");
  const block = `<script type="application/json" id="harness-motion">${scriptSafeJson(doc)}</script>\n<script>${runtime}</script>`;
  return html.replace("</body>", `${block}\n</body>`);
}

/** @returns {Promise<{ server: http.Server, port: number }>} */
function serve(/** @type {string} */ page) {
  const server = http.createServer((req, res) => {
    if (req.url !== "/render") { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(page);
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve({ server, port: /** @type {any} */ (server.address()).port })));
}

function freeze(/** @type {string} */ mp4, /** @type {number} */ durationMs) {
  try {
    const log = execFileSync("ffmpeg", ["-hide_banner", "-i", mp4, "-vf", "freezedetect=n=-60dB:d=0.3", "-map", "0:v:0", "-f", "null", "-"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    return parseFreeze(log, durationMs);
  } catch (err) {
    const e = /** @type {any} */ (err);
    if (e && typeof e.stderr === "string" && e.stderr.includes("freezedetect")) return parseFreeze(e.stderr, durationMs);
    if (e && typeof e.stderr === "string") return parseFreeze(e.stderr, durationMs);
    return null;
  }
}

function parseFreeze(/** @type {string} */ log, /** @type {number} */ durationMs) {
  const spans = [...log.matchAll(/freeze_duration: ([\d.]+)/g)].map((m) => Number(m[1]));
  const starts = [...log.matchAll(/freeze_start: ([\d.]+)/g)].map((m) => Number(m[1]));
  const total = spans.reduce((a, b) => a + b, 0);
  return { spans: spans.length, frozenS: +total.toFixed(2), frozenPct: +((total * 100000) / durationMs).toFixed(1), longestS: spans.length ? Math.max(...spans) : 0, starts };
}

async function main() {
  const onlyPng = process.argv.includes("--png");
  const { doc, usage } = buildTimeline();
  const html = fs.readFileSync(SCREEN, "utf8");
  const pids = extractPids(html);
  const check = validateMotion(doc, { pids });
  if (!check.ok) { console.error(JSON.stringify(check.errors.slice(0, 10), null, 2)); process.exit(1); }
  const text = JSON.stringify(doc, null, 2) + "\n";
  fs.writeFileSync(path.join(OUT, "prototipo.motion.json"), text);
  const keys = doc.tracks.reduce((n, t) => n + t.keys.length, 0);
  const eases = new Set(doc.tracks.flatMap((t) => t.keys.map((k) => /** @type {any} */ (k).ease).filter(Boolean)));
  const stats = { tracks: doc.tracks.length, keys, storedBytes: Buffer.byteLength(text), warnings: check.warnings.length, eases: [...eases].filter((e) => e.startsWith("cubic")) };
  console.log(JSON.stringify(stats));
  console.log(JSON.stringify(Object.fromEntries([...usage].map(([r, s]) => [r, [...s]]))));

  const { server, port } = await serve(compose(html, doc));
  const renderUrl = `http://127.0.0.1:${port}/render`;
  try {
    const { browser } = await launchBrowser();
    try {
      const screen = await openScreen(browser, { url: renderUrl, width: 1080, height: 1920, scale: 1 });
      for (const [name, ms] of SHOTS) fs.writeFileSync(path.join(OUT, `${name}.png`), await screen.shot(Number(ms)));
      const extra = process.env.PROTO_SHOTS ? process.env.PROTO_SHOTS.split(",").map(Number) : [];
      for (const ms of extra) fs.writeFileSync(path.join(require("os").tmpdir(), `proto-${ms}.png`), await screen.shot(ms));
      await screen.close();
    } finally { await browser.close(); }
    if (onlyPng) return;
    const started = Date.now();
    const outFile = path.join(OUT, "prototipo.mp4");
    const result = await runExport({ renderUrl, port, doc, format: "mp4", fps: 30, scale: 1, outFile });
    console.log(JSON.stringify({ mp4: result.file, frames: result.frames, bytes: result.bytes, width: result.width, height: result.height, seconds: Math.round((Date.now() - started) / 1000) }));
    const fz = freeze(outFile, doc.duration);
    console.log(JSON.stringify({ freezedetect: fz, scenes: SCENES.map((s) => s.id) }));
  } finally {
    server.close();
  }
}

main().catch((err) => { console.error(err); process.exit(1); });
