// @ts-check
const path = require("path");
const { getProjects, send } = require("../config");
const { serveSiteFile } = require("../services/site-native/site-runtime.service");

const SLUG = /^[a-z0-9][a-z0-9_-]{0,59}$/i;

/** GET /api/project/:slug/design/prototypes/:protoId/site[/<file>]: the kept site, run live in the sandbox. */
async function apiSiteRuntime({ req, res, params: [slug, protoId, rel] }) {
  if (!SLUG.test(String(slug || ""))) return send(res, 400, { error: "Identificador de projeto inválido." });
  // Relative URLs of the site (css/app.css, js/main.js) resolve against this path, so it must end with a slash.
  if (rel === undefined && !/\/site\/(\?.*)?$/.test(req.url || "")) { res.writeHead(302, { Location: `${(req.url || "").split("?")[0]}/` }); return res.end(); }
  let file = "";
  try { file = decodeURIComponent(rel || ""); } catch { return send(res, 400, { error: "Caminho inválido." }); }
  const out = serveSiteFile(path.join(getProjects(), slug), protoId, file);
  for (const [k, v] of Object.entries(out.headers)) res.setHeader(k, v);
  res.writeHead(out.status);
  return res.end(out.body);
}

module.exports = { apiSiteRuntime };
