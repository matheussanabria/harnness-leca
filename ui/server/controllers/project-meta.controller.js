// @ts-check
// EP-22.02: GET /api/projects (light list with classification and stats) and POST /api/project/:slug/meta.
// Metadata comes from project-meta.service (22.01); counts come from the overview cache, so no extra scan per request.
const netLib = require("../../../tools/lib/network");
const { send, slugs, readJsonBody } = require("../config");
const { overviewCached } = require("../services/project.service");
const { ProjectCreateError, createProject } = require("../services/project-create.service");
const { ProjectMetaError, readTaxonomy, listMeta, writeMeta } = require("../services/project-meta.service");

/** Stats of one project from the overview cache; a project that cannot be read has zeroes, never breaks the list. @param {string} slug */
function statsOf(slug) {
  try {
    const summary = overviewCached(slug, false);
    return { chatCount: summary.chats || 0, lastChatAt: summary.lastChatAt || null, pendingReviews: summary.review?.pendentes || 0 };
  } catch {
    return { chatCount: 0, lastChatAt: null, pendingReviews: 0 };
  }
}

const yieldToServer = () => new Promise((resolve) => setImmediate(resolve));

/** GET /api/projects. With a cold cache each project is scanned; yielding between them keeps the server answering. */
async function apiProjectsList({ res }) {
  const projects = [];
  for (const meta of listMeta(slugs().sort())) {
    projects.push({
      slug: meta.slug,
      category: meta.category,
      tags: meta.tags,
      pinned: meta.pinned,
      archived: meta.archived,
      ...statsOf(meta.slug),
      invalid: meta.invalid,
    });
    await yieldToServer();
  }
  return send(res, 200, {
    projects,
    taxonomy: readTaxonomy().categories,
    invalidCount: projects.filter((project) => project.invalid).length,
  });
}

/** @param {any} res @param {ProjectMetaError} error */
const sendError = (res, error) => send(res, error.status, { error: error.message, code: error.code, field: error.field });

/** POST /api/project/:slug/meta: loopback only, merge write. */
async function apiProjectMetaSave({ req, res, params: [slug] }) {
  if (!netLib.isLocalhostRequest(req)) return send(res, 403, { error: "Acao restrita ao loopback.", code: "FORBIDDEN" });
  let body;
  try {
    body = await readJsonBody(req);
  } catch {
    return send(res, 400, { error: "Corpo invalido: envie um JSON.", code: "INVALID_BODY", field: "body" });
  }
  try {
    return send(res, 200, writeMeta(slug, body));
  } catch (error) {
    if (error instanceof ProjectMetaError) return sendError(res, error);
    return send(res, 500, { error: "Falha ao gravar os metadados.", code: "INTERNAL_ERROR" });
  }
}

/** POST /api/projects (EP-22.07): loopback only. */
async function apiProjectCreate({ req, res }) {
  if (!netLib.isLocalhostRequest(req)) return send(res, 403, { error: "Acao restrita ao loopback.", code: "FORBIDDEN" });
  let body;
  try {
    body = await readJsonBody(req);
  } catch {
    return send(res, 400, { error: "Corpo invalido: envie um JSON.", code: "INVALID_BODY", field: "body" });
  }
  try {
    return send(res, 201, createProject(body || {}));
  } catch (error) {
    if (error instanceof ProjectCreateError) return sendError(res, error);
    return send(res, 500, { error: "Falha ao criar o projeto.", code: "INTERNAL_ERROR" });
  }
}

module.exports = { apiProjectsList, apiProjectMetaSave, apiProjectCreate };
