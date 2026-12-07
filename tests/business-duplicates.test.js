// EP-38.06: normalization and duplicate suggestions with evidence; merge never silent and undoable.
const test = require("node:test");
const assert = require("node:assert/strict");
const { createTestDatabase } = require("../ui/server/db/connection");
const { createBusinessScanRepo } = require("../ui/server/db/repos/business-scan.repo");
const { suggestDuplicates, listSuggestions, decide } = require("../ui/server/services/business/duplicates");
const { normalizeName, normalizePhone, similarity } = require("../ui/server/services/business/normalize");

const prov = { source: "fake", fetchedAt: 1, method: "t", license: "CC0" };
const rec = (id, name, over = {}) => ({ provider: "fake", externalId: id, name, lat: -23.5, lon: -46.6, address: null, category: null, phone: null, website: null, provenance: prov, ...over });
function setup() {
  const db = createTestDatabase();
  const repo = createBusinessScanRepo(db);
  const scan = repo.createScan({ area: { name: "t", lat: -23.5, lon: -46.6, radiusM: 1000 }, segment: "dentist", provider: "fake", params: {} });
  return { db, repo, scan };
}

test("38.06: names and phones are normalized", () => {
  assert.equal(normalizeName("Clínica  Odontológica do Sorriso Ltda."), "clinica odontologica sorriso");
  assert.equal(normalizePhone("+55 (11) 3333-4444"), "1133334444");
  assert.equal(normalizePhone("123"), null);
  assert.ok(similarity("clinica sorriso", "clinica sorrizo") > 0.8);
});

test("38.06 CP-01: same phone and a similar name become a suggestion with evidence", () => {
  const { db, repo, scan } = setup();
  try {
    repo.saveRecord(scan, rec("n/1", "Clínica Sorriso", { phone: "(11) 3333-4444" }), 1);
    repo.saveRecord(scan, rec("w/2", "Clinica Sorriso Odonto", { phone: "1133334444", lat: -23.5003 }), 1);
    repo.saveRecord(scan, rec("n/3", "Pizzaria Napoli", { lat: -23.52 }), 1);
    assert.equal(suggestDuplicates(repo), 1);
    const [s] = listSuggestions(repo);
    assert.equal(s.evidence.samePhone, true);
    assert.ok(s.evidence.distanceM < 100);
    assert.equal(suggestDuplicates(repo), 0, "running again creates no repeated suggestion");
  } finally { db.close(); }
});

test("38.06 CP-02: a merge hides the duplicate, is recorded with who and undo restores both", () => {
  const { db, repo, scan } = setup();
  try {
    const a = repo.saveRecord(scan, rec("n/1", "Clínica Sorriso", { phone: "1133334444" }), 1);
    const b = repo.saveRecord(scan, rec("w/2", "Clínica Sorriso", { phone: "1133334444" }), 1);
    suggestDuplicates(repo);
    const [s] = listSuggestions(repo);
    assert.deepEqual(decide(repo, s.id, "merge", "pessoa", 5), { ok: true });
    const survivor = [a, b].map((x) => repo.getEstablishment(x.establishmentId)).find((e) => !e.mergedInto);
    assert.equal(survivor.sources.length, 2);
    assert.equal(listSuggestions(repo, "merged")[0].decidedBy, "pessoa");
    assert.deepEqual(decide(repo, s.id, "undo", "pessoa", 6), { ok: true });
    assert.equal(repo.getEstablishment(a.establishmentId).sources.length, 1);
    assert.equal(repo.getEstablishment(b.establishmentId).sources.length, 1);
    assert.equal(repo.getEstablishment(b.establishmentId).mergedInto, null);
  } finally { db.close(); }
});

test("38.06: a rejected pair is not suggested again and distinct places are left alone", () => {
  const { db, repo, scan } = setup();
  try {
    repo.saveRecord(scan, rec("n/1", "Clínica Sorriso", { phone: "1133334444" }), 1);
    repo.saveRecord(scan, rec("w/2", "Clínica Sorriso", { phone: "1133334444" }), 1);
    suggestDuplicates(repo);
    const [s] = listSuggestions(repo);
    decide(repo, s.id, "reject", "pessoa");
    assert.equal(suggestDuplicates(repo), 0);
    assert.equal(listSuggestions(repo).length, 0);
    assert.equal(decide(repo, "nope", "merge", "x").code, "not_found");
  } finally { db.close(); }
});
