// @ts-check
// Location engine HTTP API (EP-38.08, ADR-028). Same-origin guard on every POST; answers carry no absolute paths.
// The runner is a lazy singleton; boot recovery runs once, when it is first created. Tests replace `seam.providers`.
const { send, readJsonBody, postOk } = require("../config");
const { getDb } = require("../db/connection");
const { createBusinessScanRepo } = require("../db/repos/business-scan.repo");
const { createScanRunner } = require("../services/business/scan-runner.service");
const { createOverpassProvider } = require("../services/business/providers/overpass.provider");
const { createOvertureProvider, findOvertureCli } = require("../services/business/providers/overture.provider");
const { validateScanRequest } = require("../services/business/scan-contracts");
const categories = require("../services/business/categories");
const { listSuggestions, decide } = require("../services/business/duplicates");
const { createTileService } = require("../services/business/tiles.service");
const { summarizeCensus } = require("../services/business/census/census.service");

const seam = { /** @type {any[] | null} */ providers: null, /** @type {any} */ db: null, /** @type {any} */ tiles: null, /** @type {string | undefined} */ censusDir: undefined };
/** @type {{ repo: any, runner: any } | null} */
let engine = null;

function engineOf() {
  if (engine) return engine;
  const repo = createBusinessScanRepo(seam.db || getDb());
  repo.recoverInterrupted();
  engine = { repo, runner: createScanRunner({ repo, providers: seam.providers || defaultProviders() }) };
  return engine;
}
/** Test hook: forgets the singleton so the next call rebuilds it with the seam values. */
/** The first one is what the screen uses: Overture when its CLI is installed, else Overpass. */
function defaultProviders() {
  const cli = findOvertureCli();
  return [...(cli ? [createOvertureProvider({ cli })] : []), createOverpassProvider()];
}

const resetEngine = () => { engine = null; };

/** @param {import("node:http").ServerResponse} res @param {number} status @param {string} code @param {string} message @param {any} [extra] */
const fail = (res, status, code, message, extra = {}) => send(res, status, { error: message, code, ...extra });
/** @param {import("node:http").IncomingMessage} req @param {import("node:http").ServerResponse} res */
const writeGuard = (req, res) => (postOk(req) ? true : (fail(res, 403, "forbidden", "Origem não permitida."), false));

function apiBusinessCategories({ res }) {
  const { runner } = engineOf();
  send(res, 200, { categories: categories.list(), providers: runner.providers() });
}

/** Estimate shown before any call: requests and cost. */
async function apiBusinessEstimate({ req, res }) {
  if (!writeGuard(req, res)) return;
  const checked = validateScanRequest(await readJsonBody(req).catch(() => ({})));
  if (!checked.ok) return fail(res, 400, "invalid_scan", "Pedido de scan inválido.", { problems: /** @type {any} */ (checked).problems });
  const est = engineOf().runner.estimate(checked.value.provider, checked.value);
  return est.ok ? send(res, 200, est) : fail(res, 400, "unknown_provider", "Provedor desconhecido.");
}

async function apiBusinessScanCreate({ req, res }) {
  if (!writeGuard(req, res)) return;
  const checked = validateScanRequest(await readJsonBody(req).catch(() => ({})));
  if (!checked.ok) return fail(res, 400, "invalid_scan", "Pedido de scan inválido.", { problems: /** @type {any} */ (checked).problems });
  const v = checked.value;
  const { repo, runner } = engineOf();
  const est = runner.estimate(v.provider, v);
  if (!est.ok) return fail(res, 400, "unknown_provider", "Provedor desconhecido.");
  if (est.costUsd > 0 && v.confirmedCostUsd < est.costUsd) {
    return fail(res, 409, "cost_confirmation_required", "Este scan tem custo: confirme o valor estimado.", { estimate: est });
  }
  const name = v.name || `Negócios - ${v.lat.toFixed(4)}, ${v.lon.toFixed(4)}`;
  const id = repo.createScan({ area: { name, lat: v.lat, lon: v.lon, radiusM: v.radiusM }, segment: v.segment, provider: v.provider, params: { caps: v.caps, estimate: est } });
  runner.start(id);
  return send(res, 202, repo.getScan(id));
}

function apiBusinessScans({ res }) {
  send(res, 200, { scans: engineOf().repo.listScans() });
}

/** @param {{ res: any, params: string[] }} ctx */
function apiBusinessScan({ res, params: [id] }) {
  const { repo } = engineOf();
  const scan = repo.getScan(id);
  return scan ? send(res, 200, { scan, places: repo.listByScan(id) }) : fail(res, 404, "not_found", "Scan não encontrado.");
}

/** @param {{ req: any, res: any, params: string[] }} ctx */
function apiBusinessScanCancel({ req, res, params: [id] }) {
  if (!writeGuard(req, res)) return;
  const { repo, runner } = engineOf();
  if (!repo.getScan(id)) return fail(res, 404, "not_found", "Scan não encontrado.");
  return runner.cancel(id) ? send(res, 200, repo.getScan(id)) : fail(res, 409, "not_cancellable", "O scan já terminou.");
}

/** @param {{ res: any, params: string[] }} ctx */
function apiBusinessEstablishment({ res, params: [id] }) {
  const est = engineOf().repo.getEstablishment(id);
  return est ? send(res, 200, est) : fail(res, 404, "not_found", "Estabelecimento não encontrado.");
}

function apiBusinessDuplicates({ res, url }) {
  const status = url?.searchParams?.get("status") || "pending";
  send(res, 200, { duplicates: listSuggestions(engineOf().repo, ["pending", "merged", "rejected"].includes(status) ? status : "pending") });
}

/** @param {{ req: any, res: any, params: string[] }} ctx */
async function apiBusinessDuplicateDecision({ req, res, params: [id] }) {
  if (!writeGuard(req, res)) return;
  const body = await readJsonBody(req).catch(() => ({}));
  if (!["merge", "reject", "undo"].includes(body?.decision)) return fail(res, 400, "invalid_decision", "Decisão deve ser merge, reject ou undo.");
  const r = decide(engineOf().repo, id, body.decision, "pessoa");
  return r.ok ? send(res, 200, { ok: true }) : fail(res, r.code === "not_found" ? 404 : 409, r.code || "failed", "Não foi possível aplicar a decisão.");
}

/** One street map tile, through the local cache. @param {{ res: any, params: string[] }} ctx */
async function apiBusinessTile({ res, params }) {
  try {
    const tiles = seam.tiles || (seam.tiles = createTileService());
    const { png } = await tiles.get(Number(params[0]), Number(params[1]), Number(params[2]));
    res.writeHead(200, { "content-type": "image/png", "cache-control": "public, max-age=604800", "x-content-type-options": "nosniff" });
    res.end(png);
  } catch (error) {
    const status = /** @type {any} */ (error)?.status || 502;
    fail(res, status, status === 400 ? "invalid_tile" : "tile_unavailable", status === 400 ? "Tile inválido." : "O mapa de ruas não está disponível agora.");
  }
}

/** Who lives inside the circle of a scan (IBGE Census 2022); says what is missing when the state file is absent. @param {{ res: any, params: string[] }} ctx */
function apiBusinessDemographics({ res, params: [id] }) {
  const scan = engineOf().repo.getScan(id);
  if (!scan) return fail(res, 404, "not_found", "Scan não encontrado.");
  try {
    return send(res, 200, summarizeCensus(scan.area, { dir: seam.censusDir }));
  } catch (error) {
    return send(res, 200, { available: false, reason: "unreadable", detail: String(/** @type {any} */ (error)?.message || error) });
  }
}

module.exports = {
  seam, apiBusinessTile, apiBusinessDemographics, resetEngine, apiBusinessCategories, apiBusinessEstimate, apiBusinessScanCreate, apiBusinessScans, apiBusinessScan,
  apiBusinessScanCancel, apiBusinessEstablishment, apiBusinessDuplicates, apiBusinessDuplicateDecision,
};
