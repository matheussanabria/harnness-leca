// @ts-check
// EP-28.11: the words and overview routes through the real HTTP server, during and after the transcription.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { removeDir } = require("./helpers/temp-dir");

const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "harness parcial http "));
process.env.HARNESS_ROOT = ROOT;
delete process.env.HARNESS_PROJECTS_DIR;
for (const d of ["projects/demo", "projects/_template", "global"]) fs.mkdirSync(path.join(ROOT, d), { recursive: true });
const { createServer } = require("../ui/server");

const dir = path.join(ROOT, "projects", "demo", "video", "live");
const work = path.join(dir, "trabalho");
fs.mkdirSync(work, { recursive: true });
fs.mkdirSync(path.join(dir, "bruto"), { recursive: true });
fs.writeFileSync(path.join(dir, "bruto", "live.mp4"), "x");
const word = { text: "um", startMs: 1000, endMs: 1500 };

let server; let base = "";
test.before(async () => {
  server = createServer();
  await new Promise((r) => server.listen(0, "127.0.0.1", () => r(undefined)));
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(async () => { server.closeAllConnections(); server.close(); await new Promise((r) => setTimeout(r, 250)); require("../ui/server/db/connection").closeDb(); removeDir(ROOT); });

const words = () => fetch(`${base}/api/project/demo/video/live/words`);

test("CP-02: the words route answers partial while unfinished and the usual shape afterwards", async () => {
  const none = await words();
  assert.equal(none.status, 404);
  assert.equal((await none.json()).code, "no_transcription");

  const meta = { source: "bruto/live.mp4", model: "base", language: "pt", vad: true, audioBytes: 44 };
  const partial = path.join(work, "transcricao.partial.jsonl");
  fs.writeFileSync(partial, [{ meta }, { start: 1, end: 2, words: [word] }, { window: 600 }].map((l) => JSON.stringify(l)).join("\n") + "\n");
  const during = await (await words()).json();
  assert.deepEqual(during, { ok: true, language: "pt", words: [word], partial: true, transcribedUntilMs: 600000 });

  fs.writeFileSync(path.join(work, "transcricao.json"), JSON.stringify({ language: "pt", words: [word] }));
  fs.rmSync(partial);
  assert.deepEqual(await (await words()).json(), { ok: true, language: "pt", words: [word] });
});
