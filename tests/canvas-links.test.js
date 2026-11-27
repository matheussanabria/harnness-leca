// @ts-check
const os = require("node:os");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const assert = require("node:assert/strict");

const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "leca-canvas-links-"));
const SLUG = "projeto-links";
process.env.HARNESS_ROOT = ROOT;
process.env.HARNESS_PROJECTS_DIR = path.join(ROOT, "projects");
fs.mkdirSync(path.join(ROOT, "projects", SLUG), { recursive: true });

const store = require("../ui/server/services/canvas/canvas-store");
const make = (extra = {}) => store.createBoard(SLUG, { kind: "diagram", title: "d", ...extra });
const code = (fn) => { try { fn(); } catch (error) { return error.code; } return null; };

test("CP-01 links are validated, deduplicated and stored at the root", () => {
  const board = make({ links: [{ type: "story", id: "EP-21.04" }, { type: "story", id: "EP-21.04" }, { type: "agent", id: "dev" }] });
  assert.deepEqual(board.links, [{ type: "story", id: "EP-21.04" }, { type: "agent", id: "dev" }]);
  assert.deepEqual(store.readBoard(SLUG, board.id).links, board.links);
});

test("CP-02 invalid type, id, shape or more than 20 links are rejected", () => {
  for (const links of ["x", [null], [{ type: "foo", id: "a" }], [{ type: "story", id: "../x" }], [{ type: "story" }]]) {
    assert.equal(code(() => make({ links })), "INVALID_LINKS");
  }
  const many = Array.from({ length: 21 }, (_, i) => ({ type: "story", id: `S-${i}` }));
  assert.equal(code(() => make({ links: many })), "INVALID_LINKS");
});

test("CP-03 boards without links stay valid and have no links field", () => {
  const board = make();
  assert.equal("links" in board, false);
  assert.equal("links" in store.listBoards(SLUG).boards.find((entry) => entry.id === board.id), false);
});

test("CP-04 the list filters by link and the index keeps the links", () => {
  const a = make({ links: [{ type: "story", id: "EP-21.12" }] });
  make({ links: [{ type: "epic", id: "EP-21" }] });
  const hit = store.listBoards(SLUG, "story:EP-21.12").boards;
  assert.deepEqual(hit.map((entry) => entry.id), [a.id]);
  assert.deepEqual(hit[0].links, [{ type: "story", id: "EP-21.12" }]);
  assert.equal(code(() => store.listBoards(SLUG, "semdoispontos")), "INVALID_LINKS");
});

test("CP-05 update can change or clear links alone, keeping title and data", () => {
  const board = make({ links: [{ type: "agent", id: "solo" }] });
  const next = store.updateBoard(SLUG, board.id, { rev: board.rev, links: [{ type: "project", id: "harness-leca" }] });
  assert.deepEqual(next.links, [{ type: "project", id: "harness-leca" }]);
  assert.equal(next.title, "d");
  const cleared = store.updateBoard(SLUG, board.id, { rev: next.rev, links: [] });
  assert.equal("links" in cleared, false);
  assert.equal(store.listBoards(SLUG, "agent:solo").boards.length, 0);
  assert.equal(code(() => store.updateBoard(SLUG, board.id, { rev: cleared.rev })), "INVALID_BODY");
});
