// @ts-check
// EP-27.07: video job queue, upload and routes, tested through the real HTTP server.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const { Readable } = require("stream");
const { removeDir } = require("./helpers/temp-dir");

const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "harness vídeo rotas "));
process.env.HARNESS_ROOT = ROOT;
delete process.env.HARNESS_PROJECTS_DIR;
for (const d of ["projects/demo", "projects/outro", "projects/_template", "global"]) fs.mkdirSync(path.join(ROOT, d), { recursive: true });

const { createServer } = require("../ui/server");
const { createVideoQueue, cleanupLeftovers } = require("../ui/server/services/video-queue.service");
const { receiveUpload } = require("../ui/server/services/video-upload.service");
const { resolveBinary } = require("../tools/lib/video/binaries");
const ffmpeg = resolveBinary({ name: "ffmpeg", envVar: "HARNESS_FFMPEG_PATH" }).path;
const ffprobe = resolveBinary({ name: "ffprobe", envVar: "HARNESS_FFPROBE_PATH" }).path;
const REAL = { skip: !(ffmpeg && ffprobe) && "ffmpeg is not installed" };

let server;
let base = "";
test.before(async () => {
  server = createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(undefined)));
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(async () => {
  server.closeAllConnections();
  server.close();
  await new Promise((resolve) => setTimeout(resolve, 250));
  require("../ui/server/db/connection").closeDb(); // the queue keeps the database open
  removeDir(ROOT);
});

const JSON_TYPE = { "Content-Type": "application/json" };
/** @param {string} method @param {string} p @param {Record<string, string>} [headers] @param {any} [body] */
const call = (method, p, headers = {}, body) => fetch(base + p, { method, headers: { Origin: base, ...headers }, body });
/** @param {string} video @param {string} name @param {any} body */
const upload = (video, name, body) => call("POST", `/api/project/demo/video/${video}/upload?name=${encodeURIComponent(name)}`, { "Content-Type": "application/octet-stream" }, body);
/** @param {string} video @param {object} body */
const render = (video, body) => call("POST", `/api/project/demo/video/${video}/render`, JSON_TYPE, JSON.stringify(body));
const videoFile = (/** @type {string[]} */ ...parts) => path.join(ROOT, "projects", "demo", "video", ...parts);

/** A runner that only ends when released or aborted. */
function gate() {
  /** @type {Map<string, () => void>} */ const releases = new Map();
  const queue = createVideoQueue({
    run: (job, { signal }) => new Promise((resolve, reject) => {
      releases.set(job.id, () => resolve({ output: "saida/final.mp4" }));
      signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
    }),
  });
  return { queue, release: (/** @type {string} */ id) => releases.get(id)?.() };
}
const add = (/** @type {any} */ queue, slug = "demo", timeoutMs = 60000) => queue.enqueue({ slug, videoId: "v", spec: {}, timeoutMs });

test("CP-11: one job runs per project and the next starts when it ends", async () => {
  const { queue, release } = gate();
  const [a, b, c] = [add(queue), add(queue), add(queue, "outro")];
  assert.deepEqual([a.status, b.status, c.status], ["running", "queued", "running"]);
  release(a.id);
  await queue.settled(a.id);
  assert.deepEqual([a.status, a.percent, b.status], ["done", 100, "running"]);
  for (const job of [b, c]) { release(job.id); await queue.settled(job.id); }
});

test("CP-12: queued and running jobs can be cancelled and each job has its own timeout", async () => {
  const { queue } = gate();
  const [a, b, c] = [add(queue), add(queue), add(queue, "demo", 20)];
  assert.equal(queue.cancel(b.id), true);
  assert.equal(b.status, "cancelled");
  queue.cancel(a.id);
  await queue.settled(a.id);
  assert.equal(a.status, "cancelled");
  await queue.settled(c.id);
  assert.deepEqual([c.status, c.code], ["error", "job_timeout"]);
  assert.equal(queue.cancel(c.id), false);
});

test("CP-13: only old half-written files are cleaned up, never a finished video", () => {
  const dir = fs.mkdtempSync(path.join(ROOT, "limpeza-"));
  for (const name of ["velho.tmp", "novo.tmp", "final.mp4"]) fs.writeFileSync(path.join(dir, name), "x");
  const old = new Date(Date.now() - 48 * 3600 * 1000);
  for (const name of ["velho.tmp", "final.mp4"]) fs.utimesSync(path.join(dir, name), old, old);
  assert.deepEqual(cleanupLeftovers([dir, path.join(dir, "nao-existe")], Date.now()), ["velho.tmp"]);
  assert.deepEqual(fs.readdirSync(dir).sort(), ["final.mp4", "novo.tmp"]);
});

test("CP-14: uploads go to disk by type and never replace a file", async () => {
  const first = await upload("up", "minha gravação.mp4", "abc");
  assert.deepEqual([first.status, (await first.json()).file], [201, "bruto/minha gravação.mp4"]);
  assert.equal((await upload("up", "trilha.mp3", "abc")).status, 201);
  assert.equal((await upload("up", "minha gravação.mp4", "outro")).status, 409);
  assert.equal(fs.readFileSync(videoFile("up", "bruto", "minha gravação.mp4"), "utf8"), "abc");
});

test("CP-15: uploads refuse escapes, other types, large, empty and foreign requests", async () => {
  for (const [name, status] of /** @type {[string, number][]} */ ([["../a.mp4", 400], ["a/b.mp4", 400], ["..\\a.mp4", 400], [".oculto.mp4", 400], ["a.exe", 415]])) {
    assert.equal((await upload("neg", name, "x")).status, status, name);
  }
  assert.equal((await upload("neg", "vazio.mp4", "")).status, 400);
  assert.equal((await call("POST", "/api/project/nada/video/v/upload?name=a.mp4", { "Content-Type": "application/octet-stream" }, "x")).status, 404);
  assert.equal((await call("POST", "/api/project/demo/video/neg/upload?name=a.mp4", { "Content-Type": "application/octet-stream", Origin: "http://evil.test" }, "x")).status, 403);
  const dir = videoFile("neg");
  const spec = { dir, name: "grande.mp4", maxBytes: 4 };
  await assert.rejects(receiveUpload(Readable.from([Buffer.from("123"), Buffer.from("456")]), spec), (/** @type {any} */ e) => e.code === "too_large" && e.status === 413);
  await assert.rejects(receiveUpload(Readable.from([]), { ...spec, declaredBytes: 10 }), (/** @type {any} */ e) => e.code === "too_large");
  assert.deepEqual(fs.readdirSync(path.join(dir, "bruto")), []);
});

test("CP-16: the render route validates the request before queueing", async () => {
  await upload("val", "a.mp4", "x");
  const code = async (/** @type {object} */ body) => { const r = await render("val", body); return [r.status, (await r.json()).code]; };
  assert.deepEqual(await code({ source: "bruto/a.mp4" }), [400, "style_required"]);
  assert.deepEqual(await code({ source: "bruto/a.mp4", captions: false, extra: 1 }), [400, "invalid_field"]);
  assert.deepEqual(await code({ source: "bruto/a.mp4", captions: "nao" }), [400, "invalid_field"]);
  assert.deepEqual(await code({ source: "bruto/a.mp4", captions: false, timeoutMinutes: 0 }), [400, "invalid_timeout"]);
  assert.deepEqual(await code({ source: "../../a.mp4", captions: false }), [400, "invalid_path"]);
  assert.deepEqual(await code({ source: "bruto/nao.mp4", captions: false }), [404, "file_not_found"]);
});

test("CP-17: job status and cancel pass the HTTP gate and stay inside their project", async () => {
  const unknown = "/api/project/demo/video-jobs/abcdef123456";
  assert.equal((await call("GET", unknown)).status, 404);
  assert.equal((await call("DELETE", unknown, JSON_TYPE)).status, 404, "404 from the handler, not 405 from the gate");
  assert.equal((await call("DELETE", unknown, { ...JSON_TYPE, Origin: "http://evil.test" })).status, 403);
  assert.equal((await call("PUT", unknown, JSON_TYPE, "{}")).status, 405);
  assert.equal((await call("GET", "/api/project/demo/video/val/output/..%2Fbruto%2Fa.mp4")).status, 404);
  assert.equal((await call("GET", "/api/project/demo/video/val/output/a.mp4")).status, 404);
});

test("CP-18: real ffmpeg: upload, render as a job and download the result with ranges", REAL, async () => {
  const source = path.join(ROOT, "fonte.mp4");
  const made = spawnSync(/** @type {string} */ (ffmpeg), ["-y", "-v", "error", "-f", "lavfi", "-i", "color=red:size=270x480:rate=30:duration=1", "-c:v", "libx264", "-pix_fmt", "yuv420p", source], { encoding: "utf8", windowsHide: true });
  assert.equal(made.status, 0, made.stderr);
  assert.equal((await upload("real", "a.mp4", fs.readFileSync(source))).status, 201);
  const created = await render("real", { source: "bruto/a.mp4", captions: false });
  assert.equal(created.status, 202);
  const { job } = await created.json();
  let state = job;
  for (let i = 0; i < 600 && ["queued", "running"].includes(state.status); i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    state = (await (await call("GET", `/api/project/demo/video-jobs/${job.id}`)).json()).job;
  }
  assert.equal(state.status, "done", JSON.stringify(state));
  assert.equal(state.result.output, "saida/final.mp4");
  assert.equal(state.result.check.report, "saida/conferencia.md", "the check runs before the job is done");
  const report = await call("GET", "/api/project/demo/video/real/output/conferencia.md");
  assert.deepEqual([report.status, report.headers.get("content-type")], [200, "text/markdown; charset=utf-8"]);
  assert.ok(!JSON.stringify(state).includes("harness vídeo rotas"), "no absolute path in the answer");
  assert.equal((await call("GET", `/api/project/outro/video-jobs/${job.id}`)).status, 404);
  const whole = await call("GET", "/api/project/demo/video/real/output/final.mp4");
  const bytes = Buffer.from(await whole.arrayBuffer());
  assert.deepEqual([whole.status, whole.headers.get("content-type"), bytes.length], [200, "video/mp4", fs.statSync(videoFile("real", "saida", "final.mp4")).size]);
  const part = await call("GET", "/api/project/demo/video/real/output/final.mp4", { Range: "bytes=0-9" });
  assert.deepEqual([part.status, part.headers.get("content-range"), (await part.arrayBuffer()).byteLength], [206, `bytes 0-9/${bytes.length}`, 10]);
  assert.equal((await call("GET", "/api/project/demo/video/real/output/final.mp4", { Range: `bytes=${bytes.length}-` })).status, 416);
});
