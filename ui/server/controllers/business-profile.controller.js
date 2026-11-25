// @ts-check
const { send } = require("../config");
const { CanvasError, invalidJson } = require("../services/canvas/canvas-errors");
const { readBinaryBody } = require("../services/canvas/canvas-body");
const { readProfile, saveProfile } = require("../services/business-profile/profile-store");
const { PROFILE_TEMPLATE } = require("../services/business-profile/profile-schema");

const MAX_BODY_BYTES = 64 * 1024;

/**
 * @param {import("node:http").ServerResponse} res
 * @param {unknown} error
 */
function fail(res, error) {
  if (error instanceof CanvasError) {
    return send(res, error.status, { error: error.message, code: error.code, ...error.details });
  }
  return send(res, 500, { error: "Falha ao processar o perfil do negócio.", code: "INTERNAL_ERROR" });
}

/** @param {URL | undefined} url */
const projectFrom = (url) => (url && url.searchParams ? (url.searchParams.get("project") || "").trim() : "");

function apiBusinessProfileGet({ res, url }) {
  try {
    return send(res, 200, { ...readProfile(projectFrom(url)), template: PROFILE_TEMPLATE });
  } catch (error) {
    return fail(res, error);
  }
}

async function apiBusinessProfileSave({ req, res, url }) {
  try {
    const raw = await readBinaryBody(req, MAX_BODY_BYTES).catch((error) => {
      // The canvas helper speaks of image assets; this route answers with its own limit.
      if (error instanceof CanvasError && error.status === 413) {
        throw new CanvasError("O perfil do negócio passa de 64 KB.", "PROFILE_TOO_LARGE", 413);
      }
      throw error;
    });
    let body;
    try {
      body = raw.length ? JSON.parse(raw.toString("utf8")) : {};
    } catch {
      throw invalidJson();
    }
    const input = body && typeof body === "object" && !Array.isArray(body) ? body : {};
    const baseRev = input.baseRev === undefined ? null : input.baseRev;
    return send(res, 200, saveProfile(projectFrom(url), input.profile, baseRev));
  } catch (error) {
    return fail(res, error);
  }
}

module.exports = { apiBusinessProfileGet, apiBusinessProfileSave };
