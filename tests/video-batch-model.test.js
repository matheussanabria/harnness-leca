// EP-28.05: pure rules of the batch panel (ui/web/src/features/video/batch-model.ts).
const test = require("node:test");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");

const load = () => import(pathToFileURL(path.join(__dirname, "..", "ui", "web", "src", "features", "video", "batch-model.ts")).href);
const item = (over = {}) => ({ clipId: "c1", title: "A", target: "reels", folder: "c1-a", status: "done", output: "saida/recortes/c1-a/final.mp4", check: { status: "passed", report: null, sheet: null, problems: [] }, error: null, code: null, durationMs: 40000, approved: false, ...over });

test("estimate: about 0.35x the summed duration, in minutes, with the video length", async () => {
  const { estimateText, durationText } = await load();
  assert.equal(estimateText(135000), "cerca de 1 min de render para 2 min 15 s de vídeo");
  assert.equal(estimateText(60000), "menos de 1 min de render para 1 min de vídeo");
  assert.equal(estimateText(1200000), "cerca de 7 min de render para 20 min de vídeo");
  assert.equal(durationText(45000), "45 s");
  assert.equal(durationText(3720000), "1 h 02 min");
});

test("server refusals and clip errors become sentences; unknown codes still say something", async () => {
  const { refusalText, friendlyError } = await load();
  for (const code of ["stale_clips", "no_clips", "video_busy", "no_source", "file_not_found"]) assert.match(refusalText(code, "x"), /[.]$/, code);
  assert.match(refusalText("stale_clips", "x"), /recarregue/);
  assert.equal(refusalText("weird", "texto do servidor"), "texto do servidor");
  assert.match(friendlyError("ffmpeg_failed"), /codificar/);
  assert.equal(friendlyError(null), "Não foi possível gerar este recorte.");
  assert.equal(friendlyError("novo_codigo"), "Não foi possível gerar este recorte.");
});

test("actions: approval only for a finished, checked and not yet approved file; retry for error and cancelled", async () => {
  const { itemActions } = await load();
  assert.deepEqual(itemActions(item()), { watch: true, approve: true, approved: false, retry: false, details: false });
  assert.equal(itemActions(item({ approved: true })).approve, false);
  assert.equal(itemActions(item({ approved: true })).approved, true);
  assert.equal(itemActions(item({ check: { status: "failed", report: null, sheet: null, problems: [] } })).approve, false);
  assert.equal(itemActions(item({ check: null })).approve, false);
  const failed = itemActions(item({ status: "error", output: null, error: "x", code: "ffmpeg_failed" }));
  assert.deepEqual([failed.retry, failed.details, failed.watch, failed.approve], [true, true, false, false]);
  assert.equal(itemActions(item({ status: "cancelled", output: null })).retry, true);
  for (const status of ["queued", "running"]) assert.deepEqual(Object.values(itemActions(item({ status, output: null }))), [false, false, false, false, false]);
});

test("headline and overall text for running, finished with an error and cancelled batches", async () => {
  const { headline, overallText, isActive, retryable, clampPercent } = await load();
  const running = [item(), item({ clipId: "c2", status: "running" }), item({ clipId: "c3", status: "queued" })];
  assert.deepEqual(headline(running), { text: "Recorte 2 de 3 · renderizando", tone: "" });
  assert.equal(isActive(running), true);
  const finished = [item(), item({ clipId: "c2", status: "error" }), item({ clipId: "c3" })];
  assert.deepEqual(headline(finished), { text: "Lote concluído: 2 prontos, 1 com erro.", tone: "warn" });
  assert.deepEqual(retryable(finished).map((i) => i.clipId), ["c2"]);
  assert.deepEqual(headline([item(), item({ clipId: "c2", status: "cancelled" })]), { text: "Lote cancelado. 1 pronto, 1 cancelado.", tone: "warn" });
  assert.deepEqual(headline([item()]), { text: "Lote concluído: 1 pronto.", tone: "ok" });
  assert.equal(overallText(40.4, 135000), "40% do vídeo a gerar (2 min 15 s)");
  assert.equal(clampPercent(140), 100);
  assert.equal(clampPercent(Number.NaN), 0);
});

test("check summary reads the status the server sends", async () => {
  const { checkSummary } = await load();
  assert.equal(checkSummary({ status: "passed", report: null, sheet: null, problems: [] }).tone, "ok");
  assert.equal(checkSummary({ status: "attention", report: null, sheet: null, problems: [] }).tone, "warn");
  assert.equal(checkSummary({ status: "failed", report: null, sheet: null, problems: [] }).tone, "bad");
  assert.equal(checkSummary(null).tone, "warn");
});
