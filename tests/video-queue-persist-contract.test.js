// @ts-check
// EP-28.09: contract of the persistent video queue: job view, unavailable mode, video state and the repository.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { openDatabase } = require("../ui/server/db/connection");
const { createVideoJobsRepo } = require("../ui/server/db/repos/video-jobs.repo");
const { createVideoQueue } = require("../ui/server/services/video-queue.service");
const { openVideoQueue } = require("../ui/server/services/video-queue-store.service");
const { view } = require("../ui/server/services/video-job-view.service");
const { videoState } = require("../ui/server/services/video-panel-state.service");
const { removeDir } = require("./helpers/temp-dir");

/** @param {Record<string, any>} over */
function row(over) {
  return { id: "000000000001", slug: "demo", videoId: "v1", spec: { dir: "/x", kind: "render", request: {} }, timeoutMs: 60000, status: "queued", percent: 0, createdAt: 1, ...over };
}

test("CP-08 the job view keeps its fields and interrupted is the only new status", () => {
  const job = row({
    status: "done", step: "check", percent: 100, code: "c", error: "falha em /x/saida/a.tmp",
    result: { output: "saida/final.mp4", durationMs: 1, frames: 2, timingsMs: {}, warnings: [], check: {}, cuts: [], removedMs: 3, outputMs: 4, words: 5, secret: "no" },
  });
  const shown = view(job);
  assert.deepEqual(Object.keys(shown).sort(), ["code", "error", "id", "kind", "percent", "result", "status", "step", "videoId"]);
  assert.deepEqual(Object.keys(shown.result).sort(), ["check", "cuts", "durationMs", "frames", "output", "outputMs", "removedMs", "timingsMs", "warnings", "wordCount"]);
  assert.equal(shown.error, "falha em /saida/a.tmp", "the work folder is removed from the message");
  assert.equal(view(row({ status: "interrupted" })).status, "interrupted");
  assert.equal(view(row({})).kind, "render");
  assert.equal(view(row({ status: "queued", resumed: true })).resumed, true, "additive flag of a job brought back by the restart");
});

test("CP-09 a store that cannot open leaves the queue unavailable: one log line and 503 on enqueue", () => {
  /** @type {string[]} */ const lines = [];
  const queue = openVideoQueue(createVideoQueue, { run: async () => ({}) }, () => { throw new Error("migracao falhou"); }, (l) => lines.push(l));
  assert.deepEqual(lines, ["[video] fila de video indisponivel: migracao falhou"]);
  assert.throws(
    () => queue.enqueue({ slug: "demo", videoId: "v1", spec: { dir: "/x", request: {} } }),
    (/** @type {any} */ err) => err.code === "video_queue_unavailable" && err.status === 503 && /indisponivel/.test(err.message),
  );
  assert.equal(queue.get("000000000001"), null);
  assert.equal(queue.busyWith("demo", "v1"), false);
});

test("CP-09 a working store builds a normal queue and logs nothing", async () => {
  const db = openDatabase({ path: ":memory:" });
  try {
    /** @type {string[]} */ const lines = [];
    const queue = openVideoQueue(createVideoQueue, { run: async () => ({}) }, () => createVideoJobsRepo(db), (l) => lines.push(l));
    assert.deepEqual(lines, []);
    const job = queue.enqueue({ slug: "demo", videoId: "v1", spec: { dir: "/x", request: {} } });
    assert.equal(createVideoJobsRepo(db).get(job.id)?.slug, "demo");
    await queue.settled(job.id); // do not close the database under a running job
  } finally { db.close(); }
});

test("CP-10 the video state carries the last job and what a transcription can resume", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "video-estado-"));
  try {
    assert.equal(videoState(dir).lastJob, null);
    assert.equal(videoState(dir).transcriptResume, null, "no partial file");
    const shown = view(row({ status: "interrupted", spec: { dir, kind: "transcribe", request: {} } }));
    assert.deepEqual(videoState(dir, { lastJob: shown }).lastJob, shown);

    const partial = path.join(dir, "trabalho", "transcricao.partial.jsonl");
    fs.mkdirSync(path.dirname(partial), { recursive: true });
    const meta = { source: "bruto/a.mp4", model: "small", language: "pt", vad: true, audioBytes: 32000 * 3600 + 44 };
    fs.writeFileSync(partial, [{ meta }, { start: 0, end: 600, words: [] }, { window: 600 }, { start: 600, end: 650, words: [] }].map((l) => JSON.stringify(l)).join("\n") + "\n{\"cut");
    assert.deepEqual(videoState(dir).transcriptResume, { doneMs: 600000, totalMs: 3600000 * 1 });
    fs.writeFileSync(partial, [{ meta }, { window: 1800 }].map((l) => JSON.stringify(l)).join("\n") + "\n");
    assert.equal(videoState(dir).transcriptResume.doneMs, 1800000, "window in the partial file is seconds");
    fs.writeFileSync(partial, `${JSON.stringify({ meta })}\n`);
    assert.equal(videoState(dir).transcriptResume, null, "a header without a finished window has nothing to resume");
  } finally { removeDir(dir); }
});

test("the repository maps jobs to rows, lists open jobs oldest first and keeps the latest finished ones", () => {
  const db = openDatabase({ path: ":memory:" });
  try {
    const store = createVideoJobsRepo(db);
    store.insert(row({ id: "00000000000b", createdAt: 5, status: "running" }));
    store.insert(row({ id: "00000000000a", createdAt: 3 }));
    for (let i = 0; i < 5; i += 1) store.insert(row({ id: `0000000001${i}0`.slice(0, 12), createdAt: 10 + i, status: "done", finishedAt: 100 + i, result: { n: i } }));
    assert.deepEqual(store.listOpen().map((j) => j.id), ["00000000000a", "00000000000b"]);
    assert.equal(store.get("000000000100")?.spec.dir, "/x");
    assert.deepEqual(store.get("000000000100")?.result, { n: 0 });
    assert.equal(store.get("00000000000a")?.step, undefined);
    store.update("00000000000a", { step: "s", percent: 5 });
    store.update("00000000000a", { step: undefined });
    assert.equal(store.get("00000000000a")?.step, undefined);
    assert.equal(store.get("00000000000a")?.percent, 5);
    assert.equal(store.lastForVideo("demo", "v1")?.id, "000000000140", "the newest of the video");
    assert.equal(store.lastForVideo("demo", "none"), null);
    assert.equal(store.pruneFinished(2), 3);
    assert.equal(store.get("000000000100"), null);
    assert.ok(store.get("000000000140"));
    assert.ok(store.get("00000000000b"), "open jobs are never pruned");
  } finally { db.close(); }
});

test("the lazy queue opens the store on start() or first use, never when it is built", () => {
  const { createLazyVideoQueue } = require("../ui/server/services/video-queue-store.service");
  let opened = 0;
  const lazy = createLazyVideoQueue(createVideoQueue, { run: async () => ({}) }, () => { opened += 1; throw new Error("sem banco"); }, () => {});
  assert.equal(opened, 0);
  assert.equal(lazy.get("000000000001"), null);
  assert.equal(opened, 1);
  lazy.start();
  assert.equal(opened, 1, "opened once");
  assert.throws(() => lazy.enqueue({ slug: "demo", videoId: "v1", spec: { dir: "/x", request: {} } }), /indisponivel/);
});
