// @ts-check
// Where the IBGE census files live and how they are fetched (EP-38.12). One GeoPackage per state (about 55 MB for RS),
// kept in ~/.harness/census (or HARNESS_CENSUS_DIR). Fetching is a deliberate step (tools/census.js), never automatic.
const fs = require("fs");
const os = require("os");
const path = require("path");
const { Readable } = require("stream");
const { pipeline } = require("stream/promises");

const UFS = new Set("AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" "));
const FILE_RE = /^([A-Z]{2})_setores_CD2022\.gpkg$/;
const BASE = "https://ftp.ibge.gov.br/Censos/Censo_Demografico_2022/Agregados_por_Setores_Censitarios/malha_com_atributos/setores/gpkg/UF";

const censusDir = () => process.env.HARNESS_CENSUS_DIR || path.join(os.homedir(), ".harness", "census");
/** @param {string} uf */
const ibgeUrl = (uf) => `${BASE}/${uf}/${uf}_setores_CD2022.gpkg`;

/** Census files present, as { uf, file }. @param {string} [dir] */
function listCensusFiles(dir = censusDir()) {
  try {
    return fs.readdirSync(dir).flatMap((name) => {
      const m = FILE_RE.exec(name);
      return m ? [{ uf: m[1], file: path.join(dir, name) }] : [];
    });
  } catch {
    return [];
  }
}

/**
 * Downloads one state to the census folder (written to .part first, so a cut download never looks complete).
 * @param {string} uf @param {{ dir?: string, fetchImpl?: typeof fetch }} [opts]
 */
async function downloadUf(uf, opts = {}) {
  const code = String(uf).toUpperCase();
  if (!UFS.has(code)) throw new Error(`UF desconhecida: ${uf}`);
  const dir = opts.dir || censusDir();
  const res = await (opts.fetchImpl || fetch)(ibgeUrl(code));
  if (!res.ok || !res.body) throw new Error(`O IBGE respondeu ${res.status}.`);
  fs.mkdirSync(dir, { recursive: true });
  const target = path.join(dir, `${code}_setores_CD2022.gpkg`);
  await pipeline(Readable.fromWeb(/** @type {any} */ (res.body)), fs.createWriteStream(`${target}.part`));
  fs.renameSync(`${target}.part`, target);
  return target;
}

module.exports = { censusDir, ibgeUrl, listCensusFiles, downloadUf, UFS };
