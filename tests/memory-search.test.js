// EP-33.19: full-text search over memory files and the "essential" mark (CP-17 to CP-21).
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "harness-memory-search-"));
process.env.HARNESS_ROOT = TMP;
const DAI = path.join(TMP, "dai");
test.after(() => fs.rmSync(TMP, { recursive: true, force: true }));

const put = (file, text) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); };
put(path.join(DAI, ".agents", "frontend-engineer", "AGENT.md"), "# FE\n\nBuilds screens.\n");
for (const p of ["alfa", "beta"]) fs.mkdirSync(path.join(TMP, "projects", p), { recursive: true });

const scope = require("../tools/lib/memory/agent-scope");
const { searchMemory, rebuildIndex } = require("../tools/lib/memory/search");
const { setEssential, ESSENTIAL_CAP } = require("../tools/lib/memory/essential");
const index = require("../ui/server/db/memory-index");

const FE = "frontend-engineer";
const save = (slug, name, description) => scope.saveAgentMemory({
  slug, agentId: FE, daiPath: DAI, item: { name, description, type: "reference", body: "" }, options: { forceNew: true },
});
const search = (query, slug = "alfa") => searchMemory({ slug, agentId: FE, query, daiPath: DAI });
const names = (query, slug) => search(query, slug).items.map((i) => i.name);
const mark = (name, essential = true, slug = "alfa") => setEssential({ slug, agentId: FE, layer: "agent", name, essential, daiPath: DAI });
const fileOf = (slug, name) => path.join(scope.projectMemoryDir(slug, FE), "reference", `${name}.md`);

save("alfa", "formulario", "A validação mostra o erro ao lado do campo");
save("beta", "segredo-do-beta", "A validação do beta usa outro desenho");

test("EP-33 CP-17: the term is found with and without accents", () => {
  assert.deepEqual(names("validacao"), ["formulario"]);
  assert.deepEqual(names("Validação"), ["formulario"]);
  assert.deepEqual(names('") OR *'), []);
});

test("EP-33 CP-18: deleting the index and searching again gives the same result", () => {
  const before = search("campo");
  index.removeIndex();
  assert.ok(!fs.existsSync(index.indexPath()));
  assert.deepEqual(search("campo"), before);
  assert.equal(rebuildIndex({ slug: "alfa", agentId: FE, daiPath: DAI }).count, 1);
});

test("EP-33 CP-19: a search never crosses projects", () => {
  assert.deepEqual(names("validacao", "beta"), ["segredo-do-beta"]);
  assert.deepEqual(names("validacao", "alfa"), ["formulario"]);
});

test("EP-33 CP-20: outside edits and deletes are seen by the next search", () => {
  save("alfa", "grade", "Grade de doze colunas");
  assert.deepEqual(names("doze"), ["grade"]);
  const file = fileOf("alfa", "grade");
  const { parseItem, serializeItem } = require("../tools/lib/memory/item");
  const item = parseItem(fs.readFileSync(file, "utf8"));
  fs.writeFileSync(file, serializeItem({ ...item.meta, description: "Grade de oito colunas" }, item.body));
  assert.deepEqual(names("doze"), []);
  assert.deepEqual(names("oito"), ["grade"]);
  fs.rmSync(file);
  assert.deepEqual(names("oito"), []);
});

test("EP-33 CP-21: the mark lives in the file, survives a rebuild and an update", () => {
  mark("formulario");
  assert.match(fs.readFileSync(fileOf("alfa", "formulario"), "utf8"), /^essential: true$/m);
  index.removeIndex();
  assert.equal(search("campo").items[0].essential, true);
  save("alfa", "formulario", "A validação mostra o erro abaixo do campo");
  assert.equal(search("campo").items[0].essential, true);
  mark("formulario", false);
  assert.doesNotMatch(fs.readFileSync(fileOf("alfa", "formulario"), "utf8"), /essential/);
});

test("EP-33.19 RF6: the cap holds and only agent layers can be marked", () => {
  for (let i = 0; i <= ESSENTIAL_CAP; i++) save("alfa", `item-${i}`, `Fato numero ${i}`);
  for (let i = 0; i < ESSENTIAL_CAP; i++) mark(`item-${i}`);
  assert.throws(() => mark(`item-${ESSENTIAL_CAP}`), /limite/);
  assert.throws(() => setEssential({ slug: "alfa", agentId: FE, layer: "global", name: "x", essential: true, daiPath: DAI }), /essenciais/);
});

test("EP-33.19 RF8: a broken index warns, still lists, still saves, and can be rebuilt", () => {
  index.removeIndex();
  fs.writeFileSync(index.indexPath(), "not a database".repeat(200));
  const result = search("validacao");
  assert.equal(result.available, false);
  assert.ok(result.items.length > 1);
  assert.equal(save("alfa", "novo", "Gravado sem banco").status, "criado");
  assert.equal(rebuildIndex({ slug: "alfa", agentId: FE, daiPath: DAI }).available, true);
});
