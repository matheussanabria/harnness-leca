const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { createProject, DIRS } = require("../ui/server/services/project-create.service");

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "project-create-"));

test("CP-01: creates the full standard structure", () => {
  const projectsDir = tmp();
  assert.deepEqual(createProject({ name: "Loja Nova" }, { projectsDir }), { slug: "loja-nova" });
  const files = ["AGENTS.md", "instructions.md", "memory.md", "project-meta.json", "project.json", "scrum.json"];
  assert.deepEqual(fs.readdirSync(path.join(projectsDir, "loja-nova")).sort(), [...DIRS, ...files].sort());
  const board = JSON.parse(fs.readFileSync(path.join(projectsDir, "loja-nova", "scrum.json"), "utf8"));
  assert.deepEqual(board.stories, []);
});

test("CP-03: refuses repeated, reserved and invalid names without writing", () => {
  const projectsDir = tmp();
  createProject({ name: "Loja Nova" }, { projectsDir });
  const memory = path.join(projectsDir, "loja-nova", "memory.md");
  fs.writeFileSync(memory, "kept");
  assert.throws(() => createProject({ name: "loja nova" }, { projectsDir }), { code: "PROJECT_EXISTS", status: 409 });
  assert.equal(fs.readFileSync(memory, "utf8"), "kept");
  for (const name of ["", "  ", "!!!", "con", "x".repeat(61), "../..", undefined]) {
    assert.throws(() => createProject({ name }, { projectsDir }), { code: "INVALID_NAME" }, String(name));
  }
  assert.throws(() => createProject({ name: "Outro", category: "nope" }, { projectsDir }));
  assert.deepEqual(fs.readdirSync(projectsDir), ["loja-nova"]);
});
