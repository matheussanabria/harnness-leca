// @ts-check
// Who lives inside a search circle (EP-38.12), from the IBGE Census 2022 sectors. Each sector counts by the share of
// its area inside the circle (estimated by sampling points), so a sector cut by the edge adds only its inside part.
// The result is an estimate, and says so. The first query on a file builds an in-memory index of the sector boxes.
const fs = require("fs");
const { DatabaseSync } = require("node:sqlite");
const { bboxOf } = require("../geo");
const { readHeader, readRings } = require("./gpkg");
const { listCensusFiles } = require("./files");

const SAMPLES = 28;
const M_LAT = 110540;
const M_LON = 111320;
/** @type {Map<string, { stamp: number, table: string, geom: string, ids: number[], env: Float64Array, extent: number[] }>} */
const indexes = new Map();

/** @param {string} name */
const ident = (name) => (/^\w+$/.test(name) ? name : (() => { throw new Error("Unexpected name in the census file."); })());

/** @param {string} file */
function indexFor(file) {
  const stamp = fs.statSync(file).mtimeMs;
  const cached = indexes.get(file);
  if (cached && cached.stamp === stamp) return cached;
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    const table = ident(/** @type {any} */ (db.prepare("SELECT table_name FROM gpkg_contents WHERE data_type = 'features'").get()).table_name);
    const geom = ident(/** @type {any} */ (db.prepare("SELECT column_name FROM gpkg_geometry_columns WHERE table_name = ?").get(table)).column_name);
    /** @type {number[]} */
    const ids = [];
    /** @type {number[]} */
    const boxes = [];
    for (const row of /** @type {any} */ (db.prepare(`SELECT id, ${geom} AS g FROM "${table}"`).iterate())) {
      const env = row.g ? readHeader(row.g)?.env : null;
      if (!env) continue;
      ids.push(row.id);
      boxes.push(env.minX, env.minY, env.maxX, env.maxY);
    }
    const env = Float64Array.from(boxes);
    const extent = [Math.min(...boxes.filter((_, i) => i % 4 === 0)), Math.min(...boxes.filter((_, i) => i % 4 === 1)), Math.max(...boxes.filter((_, i) => i % 4 === 2)), Math.max(...boxes.filter((_, i) => i % 4 === 3))];
    const built = { stamp, table, geom, ids, env, extent };
    indexes.set(file, built);
    return built;
  } finally {
    db.close();
  }
}

/** Even-odd test over all rings, so holes work. @param {number} x @param {number} y @param {number[][][]} rings */
function inRings(x, y, rings) {
  let inside = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
  }
  return inside;
}

/** Share (0 to 1) of a polygon that lies inside the circle. @param {number[][][]} rings @param {{ lat: number, lon: number, radiusM: number }} area */
function shareInside(rings, area) {
  const cos = Math.cos((area.lat * Math.PI) / 180);
  const metric = rings.map((ring) => ring.map(([x, y]) => [(x - area.lon) * cos * M_LON, (y - area.lat) * M_LAT]));
  const xs = metric.flat().map((p) => p[0]);
  const ys = metric.flat().map((p) => p[1]);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const r2 = area.radiusM ** 2;
  if ([[minX, minY], [minX, maxY], [maxX, minY], [maxX, maxY]].every(([x, y]) => x * x + y * y <= r2)) return 1;
  let total = 0;
  let hit = 0;
  for (let i = 0; i < SAMPLES; i++) {
    for (let j = 0; j < SAMPLES; j++) {
      const x = minX + ((i + 0.5) * (maxX - minX)) / SAMPLES;
      const y = minY + ((j + 0.5) * (maxY - minY)) / SAMPLES;
      if (!inRings(x, y, metric)) continue;
      total += 1;
      if (x * x + y * y <= r2) hit += 1;
    }
  }
  if (total) return hit / total;
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  return cx * cx + cy * cy <= r2 ? 1 : 0;
}

/**
 * Population and households inside the circle, with the neighbourhoods it touches.
 * @param {{ lat: number, lon: number, radiusM: number }} area @param {{ dir?: string }} [opts]
 */
function summarizeCensus(area, opts = {}) {
  const files = listCensusFiles(opts.dir);
  if (!files.length) return { available: false, reason: "no_data" };
  const box = bboxOf(area, area.radiusM);
  const bairros = new Map();
  const cities = new Map();
  let pessoas = 0;
  let domicilios = 0;
  let sectors = 0;
  for (const { file } of files) {
    const idx = indexFor(file);
    const [w, s, e, n] = idx.extent;
    if (box.east < w || box.west > e || box.north < s || box.south > n) continue;
    const db = new DatabaseSync(file, { readOnly: true });
    try {
      const pick = db.prepare(`SELECT ${idx.geom} AS g, NM_MUN, NM_BAIRRO, v0001, v0002 FROM "${idx.table}" WHERE id = ?`);
      for (let k = 0; k < idx.ids.length; k++) {
        const [minX, minY, maxX, maxY] = [idx.env[4 * k], idx.env[4 * k + 1], idx.env[4 * k + 2], idx.env[4 * k + 3]];
        if (maxX < box.west || minX > box.east || maxY < box.south || minY > box.north) continue;
        const row = /** @type {any} */ (pick.get(idx.ids[k]));
        const share = row ? shareInside(readRings(row.g), area) : 0;
        if (share <= 0) continue;
        const people = (row.v0001 || 0) * share;
        sectors += 1;
        pessoas += people;
        domicilios += (row.v0002 || 0) * share;
        cities.set(row.NM_MUN, (cities.get(row.NM_MUN) || 0) + people);
        if (row.NM_BAIRRO) {
          const key = `${row.NM_BAIRRO}|${row.NM_MUN}`;
          bairros.set(key, (bairros.get(key) || 0) + people);
        }
      }
    } finally {
      db.close();
    }
  }
  if (!sectors) return { available: false, reason: "outside_data" };
  const areaKm2 = (Math.PI * area.radiusM ** 2) / 1e6;
  return {
    available: true, source: "IBGE, Censo Demográfico 2022", estimate: true, sectors,
    pessoas: Math.round(pessoas), domicilios: Math.round(domicilios), densityKm2: Math.round(pessoas / areaKm2),
    municipios: [...cities].map(([name, p]) => ({ name, pessoas: Math.round(p) })).sort((a, b) => b.pessoas - a.pessoas),
    bairros: [...bairros].map(([key, p]) => ({ name: key.split("|")[0], municipality: key.split("|")[1], pessoas: Math.round(p) }))
      .filter((b) => b.pessoas > 0).sort((a, b) => b.pessoas - a.pessoas).slice(0, 8),
  };
}

module.exports = { summarizeCensus, shareInside, inRings };
