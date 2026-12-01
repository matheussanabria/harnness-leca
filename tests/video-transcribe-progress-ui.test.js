// EP-28.11: the screen while the transcription runs, in a real browser. Words, overview and clips come from the real
// server over files written here; only the state of the running job is faked (no transcription engine is started).
// Needs the built island (`npm run build:web`) and a local browser, else it is skipped.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { removeDir } = require("./helpers/temp-dir");

const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "harness parcial tela "));
process.env.HARNESS_ROOT = ROOT;
delete process.env.HARNESS_PROJECTS_DIR;
for (const d of ["projects/demo", "projects/_template", "global"]) fs.mkdirSync(path.join(ROOT, d), { recursive: true });
const { createServer } = require("../ui/server");
const { spawnSync } = require("child_process");
const { resolveBinary } = require("../tools/lib/video/binaries");

const BUILT = fs.existsSync(path.join(__dirname, "..", "ui", "public", "dist"));
const dir = path.join(ROOT, "projects", "demo", "video", "live");
const work = path.join(dir, "trabalho");
const DURATION_MS = 30 * 60 * 1000;
const meta = { source: "bruto/live.mp4", model: "base", language: "pt", vad: true, audioBytes: 44 };
const word = (text, s) => ({ text, startMs: s * 1000, endMs: s * 1000 + 500 });
const windows = [
  [{ start: 5, end: 6, words: [word("primeira", 5)] }, { window: 600 }],
  [{ start: 700, end: 701, words: [word("segunda", 700)] }, { window: 1200 }],
];

function wav() {
  const pcm = Buffer.alloc(16000 * 2 * 4);
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVE", 8); h.write("fmt ", 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(16000, 24);
  h.writeUInt32LE(32000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}
const writePartial = (n) =>
  fs.writeFileSync(path.join(work, "transcricao.partial.jsonl"), [{ meta }, ...windows.slice(0, n).flat()].map((l) => JSON.stringify(l)).join("\n") + "\n");

let server; let base = ""; let browser = null; let video = false;
test.before(async () => {
  fs.mkdirSync(work, { recursive: true });
  fs.mkdirSync(path.join(dir, "bruto"), { recursive: true });
  // A real, tiny recording of 30 min so the player can seek.
  const ffmpeg = resolveBinary({ name: "ffmpeg", envVar: "HARNESS_FFMPEG_PATH" });
  if (BUILT && ffmpeg.found) {
    const made = spawnSync(String(ffmpeg.path), ["-y", "-v", "error", "-f", "lavfi", "-i", `color=size=64x36:rate=1:duration=${DURATION_MS / 1000}`, "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", "-movflags", "+faststart", path.join(dir, "bruto", "live.mp4")], { windowsHide: true });
    video = made.status === 0;
  }
  fs.writeFileSync(path.join(work, "sonda.json"), JSON.stringify({ durationMs: DURATION_MS }));
  fs.writeFileSync(path.join(work, "audio-16k.wav"), wav());
  writePartial(1);
  server = createServer();
  await new Promise((r) => server.listen(0, "127.0.0.1", () => r(undefined)));
  base = `http://127.0.0.1:${server.address().port}`;
  try {
    const { launchBrowser } = require("../tools/atelier-pilot/lib/browser");
    browser = (await launchBrowser()).browser;
  } catch { /* no browser on this machine */ }
});
test.after(async () => {
  await browser?.close();
  server.closeAllConnections(); server.close();
  await new Promise((r) => setTimeout(r, 250));
  require("../ui/server/db/connection").closeDb();
  removeDir(ROOT);
});

/** Opens the page with a fake transcription job in the given status. */
async function open(t, job, width = 1280) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  t.after(() => page.close());
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/api/project/demo/video/live/state", async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    if (body.state.step === "transcribe") body.state.lastJob = { id: "job-1", kind: "transcribe", ...job.value };
    await route.fulfill({ response, json: body });
  });
  await page.route("**/api/project/demo/video-jobs/job-1", (route) => route.fulfill({ json: { ok: true, job: { id: "job-1", kind: "transcribe", ...job.value } } }));
  await page.goto(`${base}/video?p=demo`);
  return { page, errors };
}
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const skip = () => (!BUILT ? "island not built (npm run build:web)" : !browser ? "no browser available" : !video ? "ffmpeg not available" : "");

test("CP-02 and CP-03: on screen the limit advances by itself and a mark past it keeps the player time", { timeout: 120000 }, async (t) => {
  if (skip()) return t.skip(skip());
  writePartial(1);
  const job = { value: { status: "running", percent: 33 } };
  const { page, errors } = await open(t, job);
  await page.getByRole("button", { name: /Marcar recortes agora/ }).click({ timeout: 20000 });
  await page.getByText(/Transcrevendo: texto pronto até 0?0?:?10:00/).waitFor();
  assert.equal(await page.getByRole("button", { name: /Sugerir recortes/ }).isDisabled(), true);
  assert.equal(await page.getByRole("button", { name: /Aprovar lista e gerar/ }).isDisabled(), true);
  await page.getByText("primeira").waitFor();

  // A mark past the limit: seek on the overview strip to 2/3 of the recording (20 min), then mark in and out.
  const strip = page.getByRole("slider", { name: "Linha do tempo da fonte" });
  await strip.scrollIntoViewIfNeeded(); // mouse coordinates are viewport ones
  const box = await strip.boundingBox();
  await page.mouse.click(box.x + box.width * 0.7, box.y + box.height / 2);
  await page.keyboard.press("i");
  await page.getByText(/Depois do limite transcrito/).waitFor();
  await page.mouse.click(box.x + box.width * 0.72, box.y + box.height / 2);
  await page.keyboard.press("o");
  await page.getByText("Sem texto ainda").waitFor();
  await page.getByText("Lista salva.").waitFor({ timeout: 10000 });
  const saved = JSON.parse(fs.readFileSync(path.join(work, "recortes.json"), "utf8")).items[0];
  assert.ok(Math.abs(saved.startMs - DURATION_MS * 0.7) < 5000, `start kept the player time: ${saved.startMs}`);

  writePartial(2);
  await page.getByText(/texto pronto até 0?0?:?20:00/).waitFor({ timeout: 20000 });
  assert.equal(await overflow(page), 0);

  // The job ends: the final text replaces the partial one on the same screen and the locks open.
  fs.writeFileSync(path.join(work, "transcricao.json"), JSON.stringify({ language: "pt", words: [word("primeira", 5), word("segunda", 700)] }));
  fs.rmSync(path.join(work, "transcricao.partial.jsonl"));
  job.value = { status: "done", percent: 100 };
  await page.getByText("Transcrição completa").waitFor({ timeout: 20000 });
  await page.getByText(/Seu recorte foi mantido/).waitFor();
  await page.getByRole("button", { name: /Aprovar lista e gerar 1 recorte/ }).and(page.locator(":enabled")).waitFor({ timeout: 10000 });
  assert.equal(await page.getByRole("button", { name: /Sugerir recortes/ }).isEnabled(), true);
  assert.deepEqual(errors, []);
  fs.rmSync(path.join(work, "transcricao.json"));
  fs.rmSync(path.join(work, "recortes.json"));
});

test("CP-04: an interrupted job keeps the partial view on screen, down to 320 px", { timeout: 120000 }, async (t) => {
  if (skip()) return t.skip(skip());
  writePartial(1);
  const { page, errors } = await open(t, { value: { status: "interrupted", percent: 33 } }, 320);
  await page.getByRole("button", { name: /Marcar recortes agora/ }).click({ timeout: 20000 });
  await page.getByText(/Interrompida: texto pronto até/).waitFor();
  assert.equal(await page.getByRole("button", { name: /Tentar de novo/ }).first().isEnabled(), true);
  const strip = page.getByRole("slider", { name: "Linha do tempo da fonte" });
  await strip.scrollIntoViewIfNeeded(); // mouse coordinates are viewport ones
  const box = await strip.boundingBox();
  await page.mouse.click(box.x + box.width * 0.7, box.y + box.height / 2);
  // At 320 px the transcript is behind its tab.
  await page.getByRole("button", { name: "Transcrição", exact: true }).click();
  await page.getByText(/Transcrito até/).waitFor();
  await page.getByText(/ainda não tem texto/).waitFor();
  assert.equal(await overflow(page), 0);
  if (process.env.HARNESS_CAPTURE_DIR) await page.screenshot({ path: path.join(process.env.HARNESS_CAPTURE_DIR, "ep2811-320.png"), fullPage: true });
  assert.deepEqual(errors, []);
});
