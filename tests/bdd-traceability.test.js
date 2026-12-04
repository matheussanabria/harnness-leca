// @ts-check
// Every @auto scenario (CP-nn) in docs/features/*/02-bdd.feature must be named in a test title in tests/*.test.js.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const featuresDir = path.join(root, "docs", "features");

/** Ids of the @auto scenarios in one .feature text. */
function autoScenarioIds(text) {
  const ids = [];
  const lines = text.split(/\r?\n/);
  lines.forEach((line, i) => {
    const m = line.match(/^\s*Cen[aá]rio:\s*([A-Z]+-\d+)/);
    if (m && /@auto\b/.test(lines[i - 1] || "")) ids.push(m[1]);
  });
  return ids;
}

/** Text of every test title (first string of each test call) across tests/*.test.js. */
function testTitles() {
  const dir = __dirname;
  return fs.readdirSync(dir).filter((n) => n.endsWith(".test.js") && n !== "bdd-traceability.test.js")
    .flatMap((n) => [...fs.readFileSync(path.join(dir, n), "utf8").matchAll(/^\s*test\(\s*["'`]([^"'`]+)["'`]/gm)].map((m) => m[1]));
}

test("every @auto BDD scenario is named in a test title", () => {
  if (!fs.existsSync(featuresDir)) return;
  const titles = testTitles().join("\n");
  const missing = [];
  for (const slug of fs.readdirSync(featuresDir)) {
    const file = path.join(featuresDir, slug, "02-bdd.feature");
    if (!fs.existsSync(file)) continue;
    for (const id of autoScenarioIds(fs.readFileSync(file, "utf8"))) {
      if (!new RegExp(`\\b${id}\\b`).test(titles)) missing.push(`${slug}/${id}`);
    }
  }
  assert.deepEqual(missing, [], `@auto scenarios without a test title: ${missing.join(", ")}`);
});

test("autoScenarioIds only returns scenarios tagged @auto", () => {
  const text = "  @auto\n  Cenario: CP-01 a\n  @manual\n  Cenario: CP-02 b\n";
  assert.deepEqual(autoScenarioIds(text), ["CP-01"]);
});

// Strict traceability: CP ids repeat across features, so the global check above accepts another feature's
// CP-01. For the dossiers listed here, each @auto id must be named in one of that dossier's own test files.
// A dossier joins this list before its story can be accepted automatically (docs/delivery/criterios-de-aceite.md).
const STRICT = {
  "diagram-model": ["diagram-api", "diagram-boundary", "diagram-browser", "diagram-detect", "diagram-errors", "diagram-export"],
  "flow-model": ["flow-model", "flow-adapt"],
  "video-edit-contrato": ["video-schema"],
  "video-doctor": ["video-doctor"],
  "video-sonda": ["video-probe"],
  "video-cortes": ["video-cuts"],
  "video-legendas": ["video-captions", "video-captions-render"],
  "video-composicao": ["video-render", "video-render-queue"],
  "video-conferencia": ["video-check"],
  "video-ajuste-sinal": ["video-suggest-feedback"],
};

/** Ids of `ids` that no test title in `sources` names. */
function unnamed(ids, sources) {
  const titles = sources.flatMap((text) => [...text.matchAll(/^\s*test\(\s*["'`]([^"'`]+)["'`]/gm)].map((m) => m[1])).join("\n");
  return ids.filter((id) => !new RegExp(`(?<![0-9A-Za-z-])${id}(?![0-9])`).test(titles));
}

test("every @auto scenario of a strict dossier is named in its own test files", () => {
  const missing = Object.entries(STRICT).flatMap(([slug, names]) => {
    const ids = autoScenarioIds(fs.readFileSync(path.join(featuresDir, slug, "02-bdd.feature"), "utf8"));
    assert.ok(ids.length > 0, `${slug}: no @auto scenario found`);
    const sources = names.map((n) => fs.readFileSync(path.join(__dirname, `${n}.test.js`), "utf8"));
    return unnamed(ids, sources).map((id) => `${slug}/${id}`);
  });
  assert.deepEqual(missing, [], `@auto scenarios without a test in their own files: ${missing.join(", ")}`);
});

test("unnamed ignores ids that only another file names", () => {
  assert.deepEqual(unnamed(["CP-01", "CP-02"], ['test("CP-01 a", () => {});']), ["CP-02"]);
});
