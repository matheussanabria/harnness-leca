// @ts-check
"use strict";
// Share button of the Atelier: manage view-only links (authenticated API) and serve them (public `/s/<token>/`).
const path = require("path");
const { PORT, getProjects, send, postOk, readJsonBody } = require("../config");
const netLib = require("../../../tools/lib/network");
const { getProjectRepoInfo } = require("./inspect.controller");
const { getProjectDesignContext } = require("../services/project-design-context.service");
const Shares = require("../services/prototype-share.service");
const Tunnel = require("../services/share-tunnel.service");
const { siteRoot, serveSiteFile } = require("../services/site-native/site-runtime.service");

const DENIED = "Acesso negado: PIN ou localhost obrigatório.";
const MISS_LIMIT = 20;
const MISS_WINDOW_MS = 10 * 60 * 1000;
/** @type {Map<string, number[]>} */
const misses = new Map();

/** @param {import("../services/prototype-share.service").ShareLink} l */
const publicView = (l) => ({ id: l.id, path: `/s/${l.token}/`, createdAt: l.createdAt, expiresAt: l.expiresAt });

const overview = (/** @type {string} */ slug, /** @type {string} */ protoId) => ({
  ok: true,
  links: Shares.listShares(slug, protoId).map(publicView),
  ttlHours: Shares.TTL_HOURS,
  defaultTtlHours: Shares.DEFAULT_TTL_HOURS,
  tunnel: Tunnel.tunnelStatus(),
});

/** GET /api/project/:slug/design/prototypes/:protoId/share */
async function apiShareList({ res, params: [slug, protoId] }) {
  return send(res, 200, overview(slug, protoId));
}

/** POST /api/project/:slug/design/prototypes/:protoId/share  { ttlHours? } */
async function apiShareCreate({ req, res, params: [slug, protoId] }) {
  if (!postOk(req)) return send(res, 403, { error: DENIED });
  const body = await readJsonBody(req).catch(() => ({}));
  try {
    Shares.createShare({ slug, protoId, ttlHours: body && body.ttlHours });
  } catch (err) {
    return send(res, 400, { error: err instanceof Error ? err.message : String(err) });
  }
  return send(res, 200, overview(slug, protoId));
}

/** POST /api/project/:slug/design/prototypes/:protoId/share/:id/revoke */
async function apiShareRevoke({ req, res, params: [slug, protoId, id] }) {
  if (!postOk(req)) return send(res, 403, { error: DENIED });
  if (!Shares.revokeShare(slug, protoId, id)) return send(res, 404, { error: "Link não encontrado ou já revogado." });
  return send(res, 200, overview(slug, protoId));
}

/** GET /api/share/tunnel */
async function apiShareTunnelStatus({ res }) {
  return send(res, 200, { ok: true, tunnel: Tunnel.tunnelStatus() });
}

/** POST /api/share/tunnel/start|stop: only from this computer; a phone with the PIN must not open or close the tunnel. */
function tunnelAction(/** @type {"start" | "stop"} */ action) {
  return async ({ req, res }) => {
    if (!postOk(req) || !netLib.isLocalhostRequest(req)) return send(res, 403, { error: "Só o computador do Harness abre ou fecha o túnel." });
    return send(res, 200, { ok: true, tunnel: action === "start" ? Tunnel.startTunnel(PORT) : Tunnel.stopTunnel() });
  };
}

/** @param {import("http").IncomingMessage} req */
function tooManyMisses(req) {
  const key = netLib.clientKey(req);
  const now = Date.now();
  const recent = (misses.get(key) || []).filter((t) => now - t < MISS_WINDOW_MS);
  misses.set(key, recent);
  return recent.length >= MISS_LIMIT;
}

/** @param {import("http").IncomingMessage} req */
const recordMiss = (req) => {
  const key = netLib.clientKey(req);
  misses.set(key, [...(misses.get(key) || []), Date.now()]);
};

const VIEW_HEADERS = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
};

/** Static prototypes are compiled to one self-contained document; the sandbox gives it an opaque origin. */
const SINGLE_CSP = "default-src 'none'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src data: https://fonts.gstatic.com; img-src data: blob: https:; media-src data: blob:; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; sandbox allow-scripts allow-popups";

/**
 * Public, read-only view of a shared prototype. Called by the router before the PIN gate.
 * @param {import("http").IncomingMessage} req @param {import("http").ServerResponse} res @param {string} pathname
 */
function servePublicShare(req, res, pathname) {
  const reply = (/** @type {number} */ status, /** @type {string} */ text) => {
    res.writeHead(status, { ...VIEW_HEADERS, "Content-Type": "text/plain; charset=utf-8" });
    res.end(text);
  };
  if (req.method !== "GET" && req.method !== "HEAD") return reply(405, "Método não permitido.");
  const m = /^\/s\/([^/]+)(\/.*)?$/.exec(pathname);
  if (!m) return reply(404, "Link inválido ou expirado.");
  if (tooManyMisses(req)) return reply(429, "Muitas tentativas. Tente de novo mais tarde.");
  const link = Shares.resolveShare(m[1]);
  if (!link) { recordMiss(req); return reply(404, "Link inválido ou expirado."); }
  if (m[2] === undefined) { res.writeHead(302, { ...VIEW_HEADERS, Location: `/s/${m[1]}/` }); return res.end(); }

  const projectDir = path.join(getProjects(), link.slug);
  let rel = "";
  try { rel = decodeURIComponent(m[2].replace(/^\//, "")); } catch { return reply(400, "Caminho inválido."); }

  if (siteRoot(projectDir, link.protoId)) {
    const out = serveSiteFile(projectDir, link.protoId, rel);
    const headers = { ...VIEW_HEADERS, ...out.headers };
    // The entry document runs inside a CSP sandbox so the site never shares an origin with the harness API.
    if (headers["Content-Security-Policy"]) headers["Content-Security-Policy"] += "; sandbox allow-scripts allow-popups";
    res.writeHead(out.status, headers);
    return res.end(out.body);
  }
  if (rel) return reply(404, "Não encontrado.");
  try {
    const { repo } = getProjectRepoInfo(link.slug);
    const context = getProjectDesignContext(link.slug, projectDir, repo || projectDir);
    const { compileSingleHtmlPrototype } = require("../services/prototype-exporter.service");
    const html = compileSingleHtmlPrototype(projectDir, repo || projectDir, link.protoId, context);
    res.writeHead(200, { ...VIEW_HEADERS, "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": SINGLE_CSP });
    return res.end(req.method === "HEAD" ? undefined : html);
  } catch {
    return reply(404, "Protótipo indisponível.");
  }
}

module.exports = { apiShareList, apiShareCreate, apiShareRevoke, apiShareTunnelStatus, apiShareTunnelStart: tunnelAction("start"), apiShareTunnelStop: tunnelAction("stop"), servePublicShare };
