// EP-27.11: pure rules of the video panel (ui/web/src/features/video).
const test = require("node:test");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");

const load = (name) => import(pathToFileURL(path.join(__dirname, "..", "ui", "web", "src", "features", "video", name)).href);

test("CP-05: the stage follows the files, and a running render shows the render stage", async () => {
  const { stageIndex } = await load("model.ts");
  assert.deepEqual(["upload", "transcribe", "edit", "review", "done"].map((s) => stageIndex(s, false)), [0, 1, 2, 4, 4]);
  assert.equal(stageIndex("edit", true), 3);
});

test("CP-06: approval needs the watched box, a check that did not fail and no earlier approval", async () => {
  const { canApprove } = await load("model.ts");
  assert.equal(canApprove("passed", true, false), true);
  assert.equal(canApprove("attention", true, false), true);
  for (const [status, watched, approved] of [["failed", true, false], ["error", true, false], [undefined, true, false], ["passed", false, false], ["passed", true, true]]) {
    assert.equal(canApprove(status, watched, approved), false, JSON.stringify([status, watched, approved]));
  }
});

test("CP-07: a new video id is clean or refused, and times read as minutes", async () => {
  const { cleanVideoId, clock, jobLabel } = await load("model.ts");
  assert.equal(cleanVideoId("  Vídeo Ação 01! "), "video-acao-01");
  assert.equal(cleanVideoId("../x"), "x");
  assert.equal(cleanVideoId("!!!"), "");
  assert.equal(clock(65000), "1:05");
  assert.equal(jobLabel({ status: "running", step: "compose", percent: 40 }), "Montando o vídeo, 40%");
});

test("CP-08: the client reports the server's message and code, and fixes words by position", async () => {
  const { createVideoApi, VideoApiError } = await load("api.ts");
  const calls = [];
  const fake = async (url, init) => { calls.push([url, init?.method, init?.body]); return new Response(JSON.stringify(url.endsWith("/words") ? { changed: 1 } : { error: "Nao", code: "not_checked" }), { status: url.endsWith("/words") ? 200 : 400 }); };
  const api = createVideoApi("meu projeto", fake);
  await api.fixWords("a", [{ index: 2, text: "Harness" }]);
  assert.deepEqual(calls[0], ["/api/project/meu%20projeto/video/a/words", "POST", JSON.stringify({ changes: [{ index: 2, text: "Harness" }] })]);
  await assert.rejects(api.approve("a", "saida/final.mp4"), (e) => e instanceof VideoApiError && e.code === "not_checked" && e.message === "Nao");
});

test("CP-09: the removed stretches and the place of each join in the finished video", async () => {
  const { cutPoints, joinWindow } = await load("model.ts");
  const keep = [{ from: 1000, to: 3000 }, { from: 5000, to: 6000 }];
  assert.deepEqual(cutPoints(keep, 8000), [
    { n: 1, from: 0, to: 1000, joinAt: 0 },
    { n: 2, from: 3000, to: 5000, joinAt: 2000 },
    { n: 3, from: 6000, to: 8000, joinAt: 3000 },
  ]);
  assert.deepEqual(cutPoints([{ from: 0, to: 8000 }], 8000), []);
  assert.deepEqual(joinWindow(2000, 3000), { start: 0, end: 3 });
  assert.deepEqual(joinWindow(10000, 12000), { start: 7.5, end: 12 });
});

test("CP-10: the destination decides the render request, and horizontal ones go without captions", async () => {
  const { renderPayload } = await load("model.ts");
  assert.deepEqual(renderPayload("bruto/a.mp4", "box", true, "reels"), { source: "bruto/a.mp4", style: "box", autoCuts: true, target: "reels" });
  assert.deepEqual(renderPayload("bruto/a.mp4", "box", false, "youtube"), { source: "bruto/a.mp4", autoCuts: false, target: "youtube", captions: false });
});

test("EP-28.09: the interrupted notice counts kept 10-min windows and varies by job kind", async () => {
  const { interruptedSummary, jobLabel } = await load("model.ts");
  const t = interruptedSummary({ kind: "transcribe" }, { doneMs: 2_460_000, totalMs: 25_200_000 });
  assert.deepEqual(t.windows, { kept: 4, total: 42 });
  assert.equal(t.percent, 10);
  assert.match(t.message, /4 de 42 janelas de 10 min/);
  assert.equal(interruptedSummary({ kind: "transcribe" }, null).windows, null);
  assert.equal(interruptedSummary({ kind: "transcribe" }, { doneMs: 0, totalMs: 0 }).windows, null);
  assert.equal(interruptedSummary({ kind: "transcribe" }, { doneMs: 99_000_000, totalMs: 1_200_000 }).windows.kept, 2);
  assert.match(interruptedSummary({ kind: "render" }, null).message, /recomeça do início.*nenhum arquivo parcial/);
  assert.match(interruptedSummary({ kind: "cuts" }, null).message, /reiniciou/);
  assert.equal(jobLabel({ status: "interrupted", percent: 30 }), "Interrompido");
});
