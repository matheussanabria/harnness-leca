// @ts-check
// EP-35.06: game profile in the suggestion request and the Content Score computed by the server (no model, no real engine).
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { removeDir } = require("./helpers/temp-dir");

const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "harness sugestao jogo "));
process.env.HARNESS_ROOT = ROOT;
delete process.env.HARNESS_PROJECTS_DIR;
for (const d of ["projects/demo", "projects/_template", "global"]) fs.mkdirSync(path.join(ROOT, d), { recursive: true });
const game = path.join(ROOT, "knowledge", "video-intelligence", "games", "gta-vi");
fs.mkdirSync(game, { recursive: true });
fs.writeFileSync(path.join(game, "GAME_PROFILE.md"), "---\nid: gta-vi\nname: Grand Theft Auto VI\n---\n# profile\n");
fs.writeFileSync(path.join(game, "TRIGGER_CATALOG.md"), "# Catalog\n\n## 3.2 Easter eggs\n- Fantasmas.\n\n## 3.7 Missoes e narrativa\n- Missao que tranca o mapa.\n");
fs.writeFileSync(path.join(game, "EDITORIAL_RULES.md"), "- Bug nao e segredo.\n");

const { buildChunks, buildPrompt, parseAnswer } = require("../ui/server/services/video-suggest-prompt.service");
const { listGames, loadGame } = require("../ui/server/services/video-suggest-game.service");
const { scoreFrom, priorityOf } = require("../ui/server/services/video-suggest-score.service");
const { createServer } = require("../ui/server");

let server; let base = "";
test.before(async () => {
  server = createServer();
  await new Promise((r) => server.listen(0, "127.0.0.1", () => r(undefined)));
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(async () => { server.closeAllConnections(); server.close(); await new Promise((r) => setTimeout(r, 250)); require("../ui/server/db/connection").closeDb(); removeDir(ROOT); });

const chunk = buildChunks([{ startMs: 1000, endMs: 2000, text: "ola" }, { startMs: 3000, endMs: 4000, text: "mundo" }], [], 600000)[0];
const profile = /** @type {any} */ (loadGame("gta-vi"));
const notas = { surpresa: 10, impacto_visual: 9, narrativa: 8, raridade: 6, compartilhamento: 4, busca: 2 };
const answer = (/** @type {any} */ over = {}) => JSON.stringify({ momentos: [{ inicio: 5, fim: 40, titulo: "T", gancho: "G", por_que_viraliza: "R", categoria: "3.7", notas, nota: 1, ...over }] });

test("CP-01: without a game the request is the generic one", () => {
  const plain = buildPrompt(chunk);
  assert.equal(buildPrompt(chunk, { game: null }), plain);
  assert.match(plain, /"nota":<1-10>/);
  assert.ok(!plain.includes("Catalogo de momentos"));
});

test("CP-02: with a game the request carries the catalog and rules and asks for category and six grades", () => {
  const p = buildPrompt(chunk, { game: profile });
  assert.match(p, /Grand Theft Auto VI/);
  assert.match(p, /Missao que tranca o mapa/);
  assert.match(p, /Bug nao e segredo/);
  assert.match(p, /"categoria"/);
  assert.match(p, /"impacto_visual":<0-10>/);
  assert.ok(!p.includes('"nota":<1-10>'));
});

test("CP-03: the games list carries id and name and no path", async () => {
  assert.deepEqual(listGames(), [{ id: "gta-vi", name: "Grand Theft Auto VI" }]);
  const body = await (await fetch(`${base}/api/video/suggest/games`)).json();
  assert.deepEqual(body.games, [{ id: "gta-vi", name: "Grand Theft Auto VI" }]);
  assert.ok(!/knowledge|harness sugestao/.test(JSON.stringify(body)));
});

test("CP-04: an unknown game is refused with invalid_field before anything is queued", async () => {
  for (const game of ["nao-existe", "../x", 7]) {
    const res = await fetch(`${base}/api/project/demo/video/live/suggest`, { method: "POST", headers: { Origin: base, "Content-Type": "application/json" }, body: JSON.stringify({ engine: "claude", model: "haiku", count: 5, game }) });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.code, "invalid_field");
    assert.match(body.error, /game/);
  }
});

test("CP-05: the score is the weighted sum of the six grades and the model's own grade is ignored", () => {
  const [c] = parseAnswer(answer(), chunk, { game: profile });
  // 10*.2 + 6(capped)*.2 + 8*.15 + 6*.15 + 4*.15 + 2*.15 = 6.2
  assert.equal(c.score, 6.2);
  assert.equal(scoreFrom({ surpresa: 0, impacto_visual: 0, narrativa: 0, raridade: 0, compartilhamento: 0, busca: 0 })?.score, 0);
});

test("CP-06: visual impact is capped at 6 and the clip asks for a visual check", () => {
  const [c] = parseAnswer(answer(), chunk, { game: profile });
  assert.match(c.reason, /Impacto visual 6/);
  assert.match(c.reason, /VALIDACAO VISUAL NECESSARIA/);
  assert.ok(c.reason.length <= 600);
});

test("CP-07: priority comes from the score", () => {
  assert.deepEqual([8.2, 8, 6.4, 6, 4.3, 3.6].map(priorityOf), ["P0", "P0", "P1", "P1", "P2", "P3"]);
});

test("CP-08: an answer missing a grade or with a category outside the catalog is dropped", () => {
  const { busca: _drop, ...five } = notas;
  assert.deepEqual(parseAnswer(answer({ notas: five }), chunk, { game: profile }), []);
  assert.deepEqual(parseAnswer(answer({ notas: { ...notas, busca: 11 } }), chunk, { game: profile }), []);
  assert.deepEqual(parseAnswer(answer({ categoria: "9.9" }), chunk, { game: profile }), []);
  assert.equal(parseAnswer(answer(), chunk).length, 1, "without a game the generic answer is still read");
});

test("CP-09: the category and the priority are stored with the score", () => {
  const [c] = parseAnswer(answer(), chunk, { game: profile });
  assert.equal(c.category, "3.7 Missoes e narrativa");
  assert.match(c.reason, /P1\./);
});
