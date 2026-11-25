// @ts-check
// EP-26.01 CP-01: the Canvas store accepts the "carousel" kind and refuses another format on update.
const os = require("node:os");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const assert = require("node:assert/strict");

const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "leca-carousel-kind-"));
const PROJECTS = path.join(ROOT, "projects");
const SLUG = "projeto-teste";
process.env.HARNESS_ROOT = ROOT;
process.env.HARNESS_PROJECTS_DIR = PROJECTS;
fs.mkdirSync(path.join(PROJECTS, SLUG), { recursive: true });

const store = require("../ui/server/services/canvas/canvas-store");
const { MAX_CAROUSEL_SLIDES } = require("../ui/server/services/canvas/canvas-kinds");

test.after(() => fs.rmSync(ROOT, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }));

const fixture = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures/carousel/carrossel-1-apresentacao.json"), "utf8"));
const DATA = { schema: "carousel@1", ...fixture };

const invalid = (fn) => assert.throws(fn, (error) => error.code === "INVALID_SCHEMA" && error.status === 400);

test("CP-01: carousel boards round-trip and wrong shapes are refused", () => {
  const blank = store.createBoard(SLUG, { kind: "carousel", title: "Em branco", data: {} });
  assert.equal(blank.rev, 1);
  const created = store.createBoard(SLUG, { kind: "carousel", title: "Apresentação", data: DATA });
  assert.equal(created.rev, 1);
  assert.equal(store.readBoard(SLUG, created.id).data.slides.length, 7);

  const updated = store.updateBoard(SLUG, created.id, { rev: 1, data: { ...DATA, slides: DATA.slides.slice(0, 2) } });
  assert.equal(updated.rev, 2);

  invalid(() => store.updateBoard(SLUG, created.id, { rev: 2, data: { ...DATA, schema: "mermaid@1" } }));
  invalid(() => store.updateBoard(SLUG, created.id, { rev: 2, data: { schema: "carousel@1", meta: {}, slides: [] } }));
  invalid(() => store.updateBoard(SLUG, created.id, { rev: 2, data: { schema: "carousel@1", slides: [{}] } }));
  const tooMany = Array.from({ length: MAX_CAROUSEL_SLIDES + 1 }, () => ({}));
  invalid(() => store.updateBoard(SLUG, created.id, { rev: 2, data: { schema: "carousel@1", meta: {}, slides: tooMany } }));
  invalid(() => store.updateBoard(SLUG, created.id, { rev: 2, data: {} }));
});
