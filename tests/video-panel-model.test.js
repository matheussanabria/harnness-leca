// EP-27.11: pure rules of the video panel (ui/web/src/features/video).
const test = require("node:test");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");

const load = (name) => import(pathToFileURL(path.join(__dirname, "..", "ui", "web", "src", "features", "video", name)).href);

test("CP-05: the stage follows the files, and a running render shows the render stage", async () => {
  const { stageIndex } = await load("model.ts");
  assert.deepEqual(["upload", "transcribe", "edit", "review", "done"].map((s) => stageIndex(s, false)), [0, 1, 3, 5, 5]);
  assert.equal(stageIndex("edit", true), 4);
  assert.equal(stageIndex("edit", false, true), 2);
});

test("EP-28.04: a long transcribed recording opens on Recortes, a short or unprobed one on the edit screen", async () => {
  const { defaultEditView } = await load("model.ts");
  const long = 10 * 60 * 1000 + 1;
  assert.equal(defaultEditView({ transcribed: true, sourceDurationMs: long }), "clips");
  assert.equal(defaultEditView({ transcribed: true, sourceDurationMs: 10 * 60 * 1000 }), "edit");
  assert.equal(defaultEditView({ transcribed: true, sourceDurationMs: null }), "edit");
  assert.equal(defaultEditView({ transcribed: false, sourceDurationMs: long }), "edit");
  assert.equal(defaultEditView(null), "edit");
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

test("EP-28.08: copy progress in GB, short sha, name and size sources of the import card", async () => {
  const { formatGb, copyProgressText, importSize, shortSha, importName } = await load("import-model.ts");
  const size = 6.8 * 1024 ** 3;
  assert.equal(formatGb(size), "6,8");
  assert.equal(copyProgressText(47, size), "3,2 de 6,8 GB (47%)");
  assert.equal(copyProgressText(47, null), "47%");
  assert.equal(copyProgressText(47, 0), "47%");
  assert.equal(importSize({ sizeBytes: 10 }, { sizeBytes: 20 }), 10);
  assert.equal(importSize(null, { sizeBytes: 20 }), 20);
  assert.equal(importSize(null, undefined), null);
  assert.equal(shortSha("9f2c41ab00112233445566778899aabbccddeeff00112233445566778899e07d63"), "9f2c41ab…e07d63");
  assert.equal(shortSha("abc"), "abc");
  assert.equal(importName("D:\\Lives\\live.mp4", ""), "live.mp4");
  assert.equal(importName("/mnt/x/live.mp4", "  novo.mp4 "), "novo.mp4");
});

test("EP-28.08: each API code becomes a message that points to the field and the way out", async () => {
  const { importProblem } = await load("import-model.ts");
  const outside = importProblem("outside_roots", "x", ["D:\\Lives", "E:\\Gravacoes"]);
  assert.deepEqual(outside.roots, ["D:\\Lives", "E:\\Gravacoes"]);
  assert.equal(outside.field, "path");
  assert.match(outside.title, /não está liberada/);
  const off = importProblem("import_disabled", "x");
  assert.equal(off.setup, true);
  assert.match(off.hint, /\.env.*reinicie/);
  assert.equal(importProblem("file_exists", "x").field, "name");
  assert.equal(importProblem("invalid_name", "x").field, "name");
  for (const code of ["not_a_file", "not_a_video"]) assert.equal(importProblem(code, "x").field, "path");
  assert.equal(importProblem("video_busy", "x").field, null);
  assert.equal(importProblem("other", "Mensagem do servidor").title, "Mensagem do servidor");
});

test("EP-28.08: the client posts the import and keeps code and roots of the error", async () => {
  const { createVideoApi, VideoApiError } = await load("api.ts");
  const calls = [];
  const fake = async (url, init) => {
    calls.push([url, init?.method, init?.body]);
    return JSON.parse(init.body).path === "C:\\x.mp4"
      ? new Response(JSON.stringify({ error: "Fora", code: "outside_roots", roots: ["D:\\Lives"] }), { status: 403 })
      : new Response(JSON.stringify({ ok: true, job: { id: "j1", kind: "import", status: "queued", percent: 0 }, sizeBytes: 7 }), { status: 202 });
  };
  const api = createVideoApi("p", fake);
  assert.equal((await api.importFile("v", "D:\\Lives\\a.mp4", "b.mp4")).job.id, "j1");
  assert.deepEqual(calls[0], ["/api/project/p/video/v/import", "POST", JSON.stringify({ path: "D:\\Lives\\a.mp4", name: "b.mp4" })]);
  await api.importFile("v", "D:\\Lives\\a.mp4");
  assert.equal(calls[1][2], JSON.stringify({ path: "D:\\Lives\\a.mp4" }));
  await assert.rejects(api.importFile("v", "C:\\x.mp4"), (e) => e instanceof VideoApiError && e.code === "outside_roots" && e.roots[0] === "D:\\Lives");
});
