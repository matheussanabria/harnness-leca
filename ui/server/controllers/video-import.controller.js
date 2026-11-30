// @ts-check
"use strict";
// Import of a recording on disk through the panel (EP-28.08 part 2): the request is checked at once so errors come back
// in the answer, then the copy or link runs as a queued job.
const { getProjects, send, readJsonBody } = require("../config");
const { HttpError, fail, checkWrite, checkProject, queue, view } = require("./video.controller");
const { checkImport } = require("../services/video-import-check.service");
const { importRoots } = require("../services/video-import-roots.service");
const { ensureVideoDirs } = require("../../../tools/lib/video/paths");

const STATUS = { import_disabled: 409, outside_roots: 403, not_a_file: 404, not_a_video: 400, invalid_name: 400, file_exists: 409 };

/** POST /api/project/:slug/video/:id/import  { path, name? } */
async function apiVideoImport({ req, res, params: [slug, id] }) {
  try {
    checkWrite(req); checkProject(slug);
    const input = await readJsonBody(req).catch(() => { throw new HttpError(400, "invalid_json", "O corpo nao e um JSON valido."); });
    if (!input || typeof input !== "object" || Array.isArray(input)) throw new HttpError(400, "invalid_json", "O corpo precisa ser um objeto JSON.");
    if (typeof input.path !== "string" || !input.path) throw new HttpError(400, "invalid_field", "Informe o caminho do arquivo (path).");
    if (input.name !== undefined && typeof input.name !== "string") throw new HttpError(400, "invalid_field", "Campo invalido: name.");
    const { dir } = ensureVideoDirs(getProjects(), slug, id);
    let checked;
    try {
      checked = await checkImport({ filePath: input.path, dir, name: input.name });
    } catch (err) {
      const code = /** @type {any} */ (err)?.code;
      // Codes of the check carry a status; probe codes (strings) go through `fail` as 400, anything else stays private.
      if (!Object.hasOwn(STATUS, code)) throw err;
      const extra = code === "outside_roots" ? { roots: importRoots().roots } : {};
      return send(res, STATUS[/** @type {keyof typeof STATUS} */ (code)], { error: /** @type {Error} */ (err).message, code, ...extra });
    }
    if (queue.busyWith(slug, id)) throw new HttpError(409, "video_busy", "Ja ha um trabalho em andamento neste video.");
    const request = { path: input.path, ...(input.name !== undefined ? { name: input.name } : {}) };
    const job = queue.enqueue({ slug, videoId: id, spec: { dir, kind: "import", request }, timeoutMs: 6 * 60 * 60 * 1000 });
    // sizeBytes sits beside the job (the job view keeps its fields) so the panel can show "3,2 de 6,8 GB" while copying.
    return send(res, 202, { ok: true, job: view(job), sizeBytes: checked.sizeBytes });
  } catch (err) { return fail(res, err); }
}

module.exports = { apiVideoImport };
