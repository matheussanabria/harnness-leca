// EP-38.12: IBGE census sectors inside a circle, read from a GeoPackage built here (a SQLite file with WKB blobs).
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { DatabaseSync } = require("node:sqlite");
const { readRings, readHeader } = require("../ui/server/services/business/census/gpkg");
const { summarizeCensus, inRings } = require("../ui/server/services/business/census/census.service");
const { downloadUf, listCensusFiles, ibgeUrl } = require("../ui/server/services/business/census/files");

const C = { lat: -29.93, lon: -51.07 };
const COS = Math.cos((C.lat * Math.PI) / 180);
const dLon = (m) => m / (111320 * COS);
const dLat = (m) => m / 110540;

/** Square of `half` meters around a point given in meters east and north of the center. */
const square = (east, north, half) => {
  const x = C.lon + dLon(east);
  const y = C.lat + dLat(north);
  const w = dLon(half);
  const h = dLat(half);
  return [[x - w, y - h], [x + w, y - h], [x + w, y + h], [x - w, y + h], [x - w, y - h]];
};

function wkbPolygon(rings) {
  const parts = [Buffer.from([1]), Buffer.alloc(8)];
  parts[1].writeUInt32LE(3, 0);
  parts[1].writeUInt32LE(rings.length, 4);
  for (const ring of rings) {
    const n = Buffer.alloc(4);
    n.writeUInt32LE(ring.length);
    parts.push(n, Buffer.concat(ring.map(([x, y]) => { const b = Buffer.alloc(16); b.writeDoubleLE(x, 0); b.writeDoubleLE(y, 8); return b; })));
  }
  return Buffer.concat(parts);
}

function geomBlob(wkb, rings) {
  const xs = rings.flat().map((p) => p[0]);
  const ys = rings.flat().map((p) => p[1]);
  const head = Buffer.alloc(40);
  head.write("GP", 0, "latin1");
  head[3] = 3; // little endian, envelope xy
  head.writeInt32LE(4674, 4);
  [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)].forEach((v, i) => head.writeDoubleLE(v, 8 + 8 * i));
  return Buffer.concat([head, wkb]);
}

function fixture(rows) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "harness-census-test-"));
  const db = new DatabaseSync(path.join(dir, "RS_setores_CD2022.gpkg"));
  db.exec("CREATE TABLE gpkg_contents (table_name TEXT, data_type TEXT); CREATE TABLE gpkg_geometry_columns (table_name TEXT, column_name TEXT);");
  db.exec("INSERT INTO gpkg_contents VALUES ('setores', 'features'); INSERT INTO gpkg_geometry_columns VALUES ('setores', 'geom');");
  db.exec("CREATE TABLE setores (id INTEGER PRIMARY KEY, geom BLOB, NM_MUN TEXT, NM_BAIRRO TEXT, v0001 INTEGER, v0002 INTEGER)");
  const put = db.prepare("INSERT INTO setores (geom, NM_MUN, NM_BAIRRO, v0001, v0002) VALUES (?, ?, ?, ?, ?)");
  for (const r of rows) put.run(geomBlob(wkbPolygon([r.ring]), [r.ring]), r.mun, r.bairro ?? null, r.pessoas, r.dom);
  db.close();
  return dir;
}

test("38.12 CP-01: the reader gives the box and the rings of a polygon", () => {
  const ring = square(0, 0, 100);
  const blob = geomBlob(wkbPolygon([ring]), [ring]);
  assert.equal(readHeader(blob).env.minX, Math.min(...ring.map((p) => p[0])));
  assert.deepEqual(readRings(blob), [ring]);
  assert.throws(() => readRings(Buffer.from("nope, not a geometry")), /Not a GeoPackage geometry/);
});

test("38.12: a hole is outside the polygon", () => {
  const outer = [[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]];
  const hole = [[4, 4], [6, 4], [6, 6], [4, 6], [4, 4]];
  assert.equal(inRings(2, 2, [outer, hole]), true);
  assert.equal(inRings(5, 5, [outer, hole]), false);
  assert.equal(inRings(20, 5, [outer, hole]), false);
});

test("38.12 CP-02: a sector inside counts whole, one cut by the edge counts partly, one far away not at all", () => {
  const dir = fixture([
    { ring: square(0, 0, 100), mun: "Cachoeirinha", pessoas: 100, dom: 40, bairro: "Centro" },
    { ring: square(1000, 0, 100), mun: "Gravataí", pessoas: 200, dom: 80 },
    { ring: square(3000, 0, 100), mun: "Longe", pessoas: 999, dom: 999 },
  ]);
  try {
    const r = summarizeCensus({ ...C, radiusM: 1000 }, { dir });
    assert.equal(r.available, true);
    assert.equal(r.sectors, 2);
    assert.ok(r.pessoas > 100 + 200 * 0.3 && r.pessoas < 100 + 200 * 0.6, `partial share, got ${r.pessoas}`);
    assert.deepEqual(new Set(r.municipios.map((m) => m.name)), new Set(["Cachoeirinha", "Gravataí"]));
    assert.deepEqual(r.bairros, [{ name: "Centro", municipality: "Cachoeirinha", pessoas: 100 }], "only sectors that have a neighbourhood name");
    assert.equal(r.densityKm2, Math.round(r.pessoas / ((Math.PI * 1000 ** 2) / 1e6)));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("38.12 CP-03: without the file, or outside its state, it says what is missing instead of guessing", () => {
  const empty = fs.mkdtempSync(path.join(os.tmpdir(), "harness-census-empty-"));
  const dir = fixture([{ ring: square(0, 0, 100), mun: "A", pessoas: 10, dom: 4 }]);
  try {
    assert.deepEqual(summarizeCensus({ ...C, radiusM: 500 }, { dir: empty }), { available: false, reason: "no_data" });
    assert.deepEqual(summarizeCensus({ lat: -23.55, lon: -46.63, radiusM: 500 }, { dir }), { available: false, reason: "outside_data" });
  } finally { fs.rmSync(empty, { recursive: true, force: true }); fs.rmSync(dir, { recursive: true, force: true }); }
});

test("38.12: the state file is downloaded to a .part first and only known states are accepted", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "harness-census-dl-"));
  const seen = [];
  const body = new Response("gpkg-bytes").body;
  try {
    await assert.rejects(downloadUf("XX", { dir }), /UF desconhecida/);
    const target = await downloadUf("rs", { dir, fetchImpl: async (url) => { seen.push(url); return { ok: true, status: 200, body }; } });
    assert.equal(seen[0], ibgeUrl("RS"));
    assert.equal(fs.readFileSync(target, "utf8"), "gpkg-bytes");
    assert.equal(fs.existsSync(`${target}.part`), false);
    assert.deepEqual(listCensusFiles(dir).map((f) => f.uf), ["RS"]);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
