// @ts-check
// EP-22.01: project metadata (category, tags, pinned, archived) in projects/<slug>/project-meta.json.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const assert = require("node:assert/strict");

// Set before any module reads the root: nothing here touches the real projects/ folder.
const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "harness-project-meta-"));
const PROJECTS = path.join(ROOT, "projects");
process.env.HARNESS_ROOT = ROOT;
process.env.HARNESS_PROJECTS_DIR = PROJECTS;

const REPO_TAXONOMY = path.join(__dirname, "..", "global", "project-taxonomy.json");
fs.mkdirSync(path.join(ROOT, "global"), { recursive: true });
fs.mkdirSync(PROJECTS, { recursive: true });
fs.copyFileSync(REPO_TAXONOMY, path.join(ROOT, "global", "project-taxonomy.json"));

const { defaultMeta, normalizeTag, normalizeTags, validateMeta } = require("../ui/server/services/project-meta-normalize");
const service = require("../ui/server/services/project-meta.service");

const TAXONOMY = JSON.parse(fs.readFileSync(REPO_TAXONOMY, "utf8"));
const metaFile = (slug) => path.join(PROJECTS, slug, "project-meta.json");
let counter = 0;
/** A fresh project folder per test, so cases never share state. */
function project(content) {
  const slug = `proj-${++counter}`;
  fs.mkdirSync(path.join(PROJECTS, slug), { recursive: true });
  if (content !== undefined) fs.writeFileSync(metaFile(slug), content);
  return slug;
}
const rejected = (fn) => { try { fn(); } catch (error) { return error; } return assert.fail("expected the call to throw"); };

test.after(() => fs.rmSync(ROOT, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }));

test("CP-01: project without project-meta.json returns the defaults", () => {
  const slug = project();
  const meta = service.readMeta(slug);
  assert.deepEqual(meta, { ...defaultMeta(), invalid: false });
  assert.equal(meta.category, null);
  assert.deepEqual(meta.tags, []);
  assert.equal(fs.existsSync(metaFile(slug)), false, "reading never creates the file");
});

test("CP-02: tags are normalized and keep their order", () => {
  const result = normalizeTags(["  Saude ", "FINANCAS", "saude", "Casa"]);
  assert.deepEqual(result, { ok: true, value: ["saude", "financas", "casa"] });
  assert.deepEqual(normalizeTag("  Ab "), { ok: true, value: "ab" });
  assert.equal(normalizeTags(["x".repeat(24)]).ok, true, "24 characters is the limit and is accepted");
  assert.equal(normalizeTags(Array.from({ length: 8 }, (_, i) => `t${i}`)).ok, true, "8 tags is the limit and is accepted");
});

test("CP-03: an invalid tag is rejected with code and field, never truncated", () => {
  const long = normalizeTags(["ok", "x".repeat(25)]);
  assert.equal(long.ok, false);
  assert.equal(long.error.code, "INVALID_TAG");
  assert.equal(long.error.field, "tags[1]");
  const empty = normalizeTags(["  "]);
  assert.deepEqual([empty.error.code, empty.error.field], ["INVALID_TAG", "tags[0]"]);
  const notText = normalizeTags(["a", 7]);
  assert.deepEqual([notText.error.code, notText.error.field], ["INVALID_TAG", "tags[1]"]);
  const many = normalizeTags(Array.from({ length: 9 }, (_, i) => `t${i}`));
  assert.deepEqual([many.error.code, many.error.field], ["TOO_MANY_TAGS", "tags"]);
  const notList = normalizeTags("saude");
  assert.deepEqual([notList.error.code, notList.error.field], ["INVALID_FIELD", "tags"]);
});

test("CP-04: a category from the taxonomy and null are accepted", () => {
  assert.equal(validateMeta({ ...defaultMeta(), category: "trabalho" }, TAXONOMY).ok, true);
  assert.equal(validateMeta({ ...defaultMeta(), category: null }, TAXONOMY).ok, true);
});

test("CP-05: a category outside the taxonomy is rejected", () => {
  const result = validateMeta({ ...defaultMeta(), category: "inexistente" }, TAXONOMY);
  assert.equal(result.ok, false);
  assert.deepEqual([result.error.code, result.error.field], ["INVALID_CATEGORY", "category"]);
});

test("CP-06: reading is tolerant and never throws", () => {
  const cases = {
    empty: "",
    "bad json": "{ not json",
    "wrong type": JSON.stringify({ ...defaultMeta(), tags: "saude" }),
    "wrong flag type": JSON.stringify({ ...defaultMeta(), pinned: "sim" }),
    "category outside the taxonomy": JSON.stringify({ ...defaultMeta(), category: "inexistente" }),
    "unknown schema": JSON.stringify({ ...defaultMeta(), schema: 2 }),
    "not an object": "[]",
  };
  for (const [label, content] of Object.entries(cases)) {
    const meta = service.readMeta(project(content));
    assert.equal(meta.invalid, true, label);
    assert.equal(typeof meta.reason.code, "string", label);
    assert.equal(meta.category, null, label);
    assert.deepEqual(meta.tags, [], label);
  }
});

test("CP-06: a project-meta.json that is a directory is invalid, not an error", () => {
  const slug = project();
  fs.mkdirSync(metaFile(slug));
  assert.equal(service.readMeta(slug).invalid, true);
});

test("CP-07: writing merges, keeps the fields that were not sent and sets updatedAt", () => {
  const slug = project();
  const first = service.writeMeta(slug, { category: "negocios", tags: ["a"], pinned: true });
  assert.equal(first.category, "negocios");
  const second = service.writeMeta(slug, { tags: ["b", "c"] });
  assert.equal(second.category, "negocios", "category survives a tags-only write");
  assert.equal(second.pinned, true);
  assert.deepEqual(second.tags, ["b", "c"]);
  assert.ok(Date.parse(second.updatedAt) >= Date.parse(first.updatedAt));
  assert.deepEqual(service.readMeta(slug), { ...second, invalid: false });
  const ownTime = rejected(() => service.writeMeta(slug, { updatedAt: "2000-01-01T00:00:00.000Z" }));
  assert.equal(ownTime.code, "INVALID_FIELD", "updatedAt belongs to the server");
  assert.equal(rejected(() => service.writeMeta(slug, { tags: ["x".repeat(30)] })).code, "INVALID_TAG");
  assert.deepEqual(service.readMeta(slug).tags, ["b", "c"], "a rejected write changes nothing");
});

test("CP-08: a failed write leaves the previous content whole and no temp file", (t) => {
  const slug = project();
  service.writeMeta(slug, { tags: ["antes"] });
  const before = fs.readFileSync(metaFile(slug), "utf8");
  t.mock.method(fs, "renameSync", () => { throw new Error("disk full"); });
  const error = rejected(() => service.writeMeta(slug, { tags: ["depois"] }));
  t.mock.restoreAll();
  assert.equal(error.code, "STORAGE_ERROR");
  assert.equal(fs.readFileSync(metaFile(slug), "utf8"), before);
  assert.deepEqual(fs.readdirSync(path.join(PROJECTS, slug)), ["project-meta.json"]);
});

test("CP-09: dangerous or unknown slugs are rejected before touching the disk", () => {
  project();
  const before = fs.readdirSync(PROJECTS).sort();
  for (const slug of ["..", "../proj-1", "a/b", "a\\b", "nao-existe", "", ".", "_template"]) {
    assert.equal(rejected(() => service.readMeta(slug)).code, "INVALID_PROJECT", `read ${JSON.stringify(slug)}`);
    assert.equal(rejected(() => service.writeMeta(slug, { pinned: true })).code, "INVALID_PROJECT", `write ${JSON.stringify(slug)}`);
  }
  assert.deepEqual(fs.readdirSync(PROJECTS).sort(), before, "no folder or file was created");
  assert.equal(fs.existsSync(path.join(ROOT, "project-meta.json")), false);
});

test("CP-10: the repository taxonomy has the four initial categories and listing returns one record per slug", () => {
  assert.equal(TAXONOMY.schema, 1);
  assert.deepEqual(TAXONOMY.categories.map((c) => c.id), ["trabalho", "negocios", "pessoal", "plataforma-ia"]);
  assert.deepEqual(TAXONOMY.categories.map((c) => c.label), ["Trabalho", "Negócios", "Pessoal", "Plataforma e IA"]);
  for (const c of TAXONOMY.categories) assert.match(c.icon, /^fa-(solid|regular) fa-[a-z-]+$/, "FontAwesome icon class, no emoji");
  assert.deepEqual(service.readTaxonomy(), TAXONOMY);
  const a = project();
  const b = project(JSON.stringify({ ...defaultMeta(), category: "pessoal" }));
  const list = service.listMeta([a, b]);
  assert.deepEqual(list.map((item) => item.slug), [a, b]);
  assert.equal(list[1].category, "pessoal");
  assert.equal(rejected(() => service.listMeta([a, "nao-existe"])).code, "INVALID_PROJECT");
});

test("a broken taxonomy file does not make reads throw", () => {
  const file = path.join(ROOT, "global", "project-taxonomy.json");
  const original = fs.readFileSync(file);
  try {
    fs.writeFileSync(file, "{ broken");
    assert.deepEqual(service.readTaxonomy(), { schema: 1, categories: [] });
    const slug = project(JSON.stringify({ ...defaultMeta(), category: "trabalho" }));
    assert.equal(service.readMeta(slug).invalid, true, "no category is known, so none is valid");
  } finally {
    fs.writeFileSync(file, original);
  }
});
