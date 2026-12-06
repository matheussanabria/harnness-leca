// @ts-check
const fs = require("fs");
const path = require("path");
const { getProjects, send, postOk } = require("../config");
const { readBody } = require("../services/artifact-import.service");
const { convertSiteUpload } = require("../services/site-native/site-native-upload.service");

const SLUG = /^[a-z0-9][a-z0-9_-]{0,59}$/i;

/** POST /api/project/:slug/design/prototypes/convert-site-native (body JSON: { folder, files: [{ path, data(base64) }] }) */
async function apiConvertSiteNative({ req, res, params: [slug] }) {
  if (!postOk(req)) return send(res, 403, { error: "Acesso negado: PIN ou localhost obrigatório." });
  if (!SLUG.test(String(slug || ""))) return send(res, 400, { error: "Identificador de projeto inválido." });
  const projectDir = path.join(getProjects(), slug);
  if (!fs.existsSync(projectDir) || !fs.statSync(projectDir).isDirectory()) return send(res, 404, { error: `Projeto '${slug}' não encontrado.` });
  try {
    let body;
    try { body = JSON.parse((await readBody(req)).toString("utf8")); } catch (err) {
      // @ts-ignore
      if (err?.status) throw err;
      return send(res, 400, { error: "Corpo da requisição inválido." });
    }
    const result = await convertSiteUpload({ projectDir, folder: String(body?.folder || ""), files: body?.files });
    return send(res, 201, result);
  } catch (err) {
    // @ts-ignore
    const status = Number(err?.status) || 500;
    // @ts-ignore
    return send(res, status, { error: err?.expose ? err.message : "Falha ao converter a pasta." });
  }
}

module.exports = { apiConvertSiteNative };
