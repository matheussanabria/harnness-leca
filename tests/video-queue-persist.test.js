// @ts-check
// EP-28.09: the video queue keeps its jobs in SQLite. A "restart" is a second queue built on the same store; the runner
// is fake, so no ffmpeg runs.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { openDatabase } = require("../ui/server/db/connection");
const { createVideoJobsRepo } = require("../ui/server/db/repos/video-jobs.repo");
const { createVideoQueue } = require("../ui/server/services/video-queue.service");
const { loadResume } = require("../ui/server/services/video-transcribe-resume.service");
const { removeDir } = require("./helpers/temp-dir");

const tick = () => new Promise((resolve) => setImmediate(resolve));

/** A job row as the queue would have stored it. @param {Record<string, any>} over */
function row(over) {
  return { id: "000000000001", slug: "demo", videoId: "v1", spec: { dir: "/x", kind: "render", request: { source: "bruto/a.mp4" } }, timeoutMs: 60000, status: "queued", percent: 0, createdAt: 1, ...over };
}

/** Fake runner: records the calls and lets the test finish each job by hand. */
function fakeRunner() {
  /** @type {{ id: string, spec: any, finish: (v?: any) => void, signal: AbortSignal, onProgress: Function }[]} */ const calls = [];
  const run = (/** @type {any} */ job, /** @type {any} */ ctx) => new Promise((resolve, reject) => {
    ctx.signal.addEventListener("abort", () => reject(new Error("aborted")));
    calls.push({ id: job.id, spec: job.spec, signal: ctx.signal, onProgress: ctx.onProgress, finish: (v = { ok: true }) => resolve(v) });
  });
  return { run, calls };
}

/** @param {(ctx: { store: any, db: any, tmp: string }) => Promise<void>} fn */
function withStore(fn) {
  return async () => {
    const db = openDatabase({ path: ":memory:" });
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "video-fila-"));
    try { await fn({ store: createVideoJobsRepo(db), db, tmp }); } finally { db.close(); removeDir(tmp); }
  };
}

test("CP-01 queued jobs survive a restart and run in the order they were created", withStore(async ({ store }) => {
  store.insert(row({ id: "00000000000b", createdAt: 20 }));
  store.insert(row({ id: "00000000000a", createdAt: 10 }));
  const { run, calls } = fakeRunner();
  const queue = createVideoQueue({ run, store });
  assert.deepEqual(calls.map((c) => c.id), ["00000000000a"], "the oldest starts, only one at a time");
  calls[0].finish();
  await queue.settled("00000000000a");
  await tick();
  assert.deepEqual(calls.map((c) => c.id), ["00000000000a", "00000000000b"]);
  calls[1].finish();
  await queue.settled("00000000000b");
  assert.equal(store.get("00000000000b")?.status, "done");
  assert.equal(queue.get("00000000000b")?.resumed, true, "a job brought back by the restart is marked as resumed");
}));

test("CP-02 a job that was running becomes interrupted and does not run by itself", withStore(async ({ store }) => {
  store.insert(row({ status: "running", step: "encode", percent: 40 }));
  const { run, calls } = fakeRunner();
  const queue = createVideoQueue({ run, store });
  await tick();
  assert.equal(calls.length, 0);
  assert.equal(queue.get("000000000001")?.status, "interrupted");
  assert.equal(store.get("000000000001")?.status, "interrupted");
  assert.equal(queue.busyWith("demo", "v1"), false, "an interrupted job does not block the video");
}));

test("CP-03 retry puts an interrupted job back in the queue with the same request and runs it", withStore(async ({ store }) => {
  store.insert(row({ status: "interrupted", step: "encode", percent: 40, error: "x", code: "y" }));
  const { run, calls } = fakeRunner();
  const queue = createVideoQueue({ run, store });
  assert.equal(queue.retry("nope"), false);
  assert.equal(queue.retry("000000000001"), true);
  assert.equal(queue.retry("000000000001"), false, "it is no longer interrupted");
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].spec, row({}).spec);
  const job = queue.get("000000000001");
  assert.equal(job?.step, undefined);
  assert.equal(job?.error, undefined);
  assert.equal(job?.code, undefined);
  assert.equal(job?.percent, 0);
  calls[0].finish({ words: 3 });
  await queue.settled("000000000001");
  assert.equal(store.get("000000000001")?.status, "done");
  assert.deepEqual(store.get("000000000001")?.result, { words: 3 });
}));

test("CP-04 a retried transcription runs again with the same spec and keeps the finished windows", withStore(async ({ store, tmp }) => {
  const partial = path.join(tmp, "trabalho", "transcricao.partial.jsonl");
  fs.mkdirSync(path.dirname(partial), { recursive: true });
  const meta = { source: "bruto/a.mp4", model: "small", language: "pt", vad: true, audioBytes: 3200044 };
  const word = (/** @type {number} */ n) => ({ text: `w${n}`, startMs: n * 1000, endMs: n * 1000 + 500 });
  fs.writeFileSync(partial, [
    { meta }, { start: 0, end: 1000, words: [word(0)] }, { window: 1000 }, { start: 1000, end: 2000, words: [word(1)] }, { window: 2000 },
    { start: 2000, end: 3000, words: [word(2)] }, // cut by the crash: no window line after it
  ].map((l) => JSON.stringify(l)).join("\n") + "\n");
  const spec = { dir: tmp, kind: "transcribe", request: { source: "bruto/a.mp4" } };
  store.insert(row({ spec, status: "running" }));

  /** @type {any[]} */ const seen = [];
  const queue = createVideoQueue({
    store,
    run: async (/** @type {any} */ job) => { seen.push({ spec: job.spec, resume: loadResume(partial, meta) }); return { words: 2 }; },
  });
  assert.equal(seen.length, 0);
  queue.retry("000000000001");
  await queue.settled("000000000001");
  assert.equal(seen.length, 1);
  assert.deepEqual(seen[0].spec, spec);
  assert.equal(seen[0].resume.resumeFrom, 2000, "only the windows after 2000 ms are left to do");
  assert.deepEqual(seen[0].resume.words.map((/** @type {any} */ w) => w.text), ["w0", "w1"]);
}));

test("CP-05 an interrupted render loses its partial output and starts from the beginning", withStore(async ({ store, tmp }) => {
  const out = path.join(tmp, "saida");
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, "final.mp4.tmp"), "half");
  fs.writeFileSync(path.join(out, "final.mp4"), "previous finished video");
  store.insert(row({ spec: { dir: tmp, kind: "render", request: { source: "bruto/a.mp4" } }, status: "running", step: "encode", percent: 70 }));
  const { run, calls } = fakeRunner();
  const queue = createVideoQueue({ run, store });
  assert.deepEqual(fs.readdirSync(out), ["final.mp4"], "the tmp is gone as soon as the queue reconciles");
  queue.retry("000000000001");
  assert.equal(calls.length, 1);
  assert.equal(queue.get("000000000001")?.percent, 0);
  assert.equal(queue.get("000000000001")?.step, undefined);
  calls[0].finish();
  await queue.settled("000000000001");
  assert.deepEqual(fs.readdirSync(out), ["final.mp4"]);
}));

test("CP-06 one job per project at a time, also with a job recovered from the store", withStore(async ({ store }) => {
  store.insert(row({ id: "00000000000a", createdAt: 1 }));
  store.insert(row({ id: "00000000000b", createdAt: 2 }));
  store.insert(row({ id: "00000000000c", createdAt: 3, status: "interrupted" }));
  store.insert(row({ id: "00000000000d", createdAt: 4, slug: "outro" }));
  const { run, calls } = fakeRunner();
  const queue = createVideoQueue({ run, store });
  assert.deepEqual(calls.map((c) => c.id).sort(), ["00000000000a", "00000000000d"], "one per project; the interrupted one waits for a retry");
  const fresh = queue.enqueue({ slug: "demo", videoId: "v2", spec: { dir: "/y", request: {} } });
  assert.equal(queue.get(fresh.id)?.status, "queued");
  assert.equal(calls.length, 2);
}));

test("CP-07 a job past its time limit ends with job_timeout, also in the store", withStore(async ({ store }) => {
  const { run } = fakeRunner();
  const queue = createVideoQueue({ run, store });
  const job = queue.enqueue({ slug: "demo", videoId: "v1", spec: { dir: "/x", request: {} }, timeoutMs: 20 });
  await queue.settled(job.id);
  assert.equal(job.status, "error");
  assert.equal(job.code, "job_timeout");
  const saved = store.get(job.id);
  assert.equal(saved?.status, "error");
  assert.equal(saved?.code, "job_timeout");
  assert.ok(saved?.finishedAt);
}));

test("every status change is written, and progress writes are throttled by step and by 2 s", withStore(async ({ store }) => {
  let clock = 1000;
  const { run, calls } = fakeRunner();
  const queue = createVideoQueue({ run, store, now: () => clock });
  const job = queue.enqueue({ slug: "demo", videoId: "v1", spec: { dir: "/x", request: {} } });
  assert.equal(store.get(job.id)?.status, "running");
  calls[0].onProgress({ step: "encode", percent: 10 });
  assert.equal(store.get(job.id)?.percent, 10, "a new step is written at once");
  clock += 500;
  calls[0].onProgress({ step: "encode", percent: 20 });
  assert.equal(store.get(job.id)?.percent, 10, "the same step within 2 s is not written");
  assert.equal(job.percent, 20, "memory is always current");
  clock += 1600;
  calls[0].onProgress({ step: "encode", percent: 30 });
  assert.equal(store.get(job.id)?.percent, 30);
  calls[0].onProgress({ step: "check", percent: 0 });
  assert.equal(store.get(job.id)?.step, "check");
  calls[0].finish();
  await queue.settled(job.id);
  assert.equal(store.get(job.id)?.status, "done");
  assert.equal(store.get(job.id)?.percent, 100);
}));

test("cancel of an interrupted job is cancelled; a new job of the same video discards interrupted ones", withStore(async ({ store }) => {
  store.insert(row({ id: "00000000000a", status: "interrupted" }));
  store.insert(row({ id: "00000000000b", status: "interrupted", videoId: "v2" }));
  const { run, calls } = fakeRunner();
  const queue = createVideoQueue({ run, store });
  assert.equal(queue.cancel("00000000000a"), true);
  assert.equal(queue.get("00000000000a")?.status, "cancelled");
  assert.equal(store.get("00000000000a")?.status, "cancelled");
  assert.equal(queue.cancel("00000000000a"), false);
  queue.enqueue({ slug: "demo", videoId: "v2", spec: { dir: "/y", request: {} } });
  assert.equal(queue.get("00000000000b")?.status, "cancelled");
  assert.equal(calls.length, 1);
}));

test("lastFor answers from memory first, then from the store after a restart", withStore(async ({ store }) => {
  const first = fakeRunner();
  const queue = createVideoQueue({ run: first.run, store });
  const job = queue.enqueue({ slug: "demo", videoId: "v1", spec: { dir: "/x", request: {} } });
  assert.equal(queue.lastFor("demo", "v1"), job);
  first.calls[0].finish();
  await queue.settled(job.id);
  const restarted = createVideoQueue({ run: fakeRunner().run, store });
  assert.equal(restarted.get(job.id), null, "finished jobs are not loaded into memory");
  assert.equal(restarted.lastFor("demo", "v1")?.id, job.id);
  assert.equal(restarted.lastFor("demo", "other"), null);
}));

test("without a store the queue behaves as the in-memory one", async () => {
  const { run, calls } = fakeRunner();
  const queue = createVideoQueue({ run });
  const job = queue.enqueue({ slug: "demo", videoId: "v1", spec: { dir: "/x", request: {} } });
  calls[0].finish();
  await queue.settled(job.id);
  assert.equal(job.status, "done");
  assert.equal(queue.lastFor("demo", "v1"), job);
  assert.equal(queue.lastFor("demo", "none"), null);
});
