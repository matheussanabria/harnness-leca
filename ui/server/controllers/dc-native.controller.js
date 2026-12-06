// @ts-check
const fs = require("fs");
const path = require("path");
const { getProjects, send, postOk } = require("../config");
const { readBody } = require("../services/artifact-import.service");
const { convertDcUpload } = require("../services/dc-native/dc-native-upload.service");

const SLUG = /^[a-z0-9][a-z0-9_-]{0,59}$/i;

/** POST /api/project/:slug/design/prototypes/convert-dc-native?name=<arquivo.dc.html> (body: bytes do arquivo) */
async function apiConvertDcNative({ req, res, params: [slug], url }) {
  if (!postOk(req)) return send(res, 403, { error: "Acesso negado: PIN ou localhost obrigatório." });
  if (!SLUG.test(String(slug || ""))) return send(res, 400, { error: "Identificador de projeto inválido." });
  const projectDir = path.join(getProjects(), slug);
  if (!fs.existsSync(projectDir) || !fs.statSync(projectDir).isDirectory()) return send(res, 404, { error: `Projeto '${slug}' não encontrado.` });
  const name = url.searchParams.get("name") || "";
  if (!name) return send(res, 400, { error: "Nome do arquivo não informado." });

  try {
    const buffer = await readBody(req);
    const result = await convertDcUpload({ projectDir, repoRoot: require("../../../tools/lib/root").ROOT, slug, name, buffer });
    return send(res, 201, result);
  } catch (err) {
    // @ts-ignore
    const status = Number(err?.status) || 500;
    // @ts-ignore
    return send(res, status, { error: err?.expose ? err.message : "Falha ao converter o arquivo." });
  }
}

module.exports = { apiConvertDcNative };
