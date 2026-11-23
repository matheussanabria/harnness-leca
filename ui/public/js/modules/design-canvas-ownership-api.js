// @ts-check
// Client of the artifact ownership routes (EP-25.13, server side in EP-25.04): list, preview, move, copy and undo.
// Fetch is injectable for tests.

/** @typedef {{ id: string, type: string, owner: string, title: string, derivedFrom: string | null, sourceKey: string | null }} ArtifactRef */

export class OwnershipError extends Error {
  /** @param {string} message @param {string} code @param {number} status */
  constructor(message, code, status) {
    super(message);
    this.name = "OwnershipError";
    this.code = code;
    this.status = status;
  }
}

/** The registry key the server uses for a Canvas board (ui/server/services/artifacts/artifact-canvas.js). */
export const canvasSourceKey = (/** @type {string} */ owner, /** @type {string} */ boardId) => `canvas:${owner}:${boardId}`;

/** @param {typeof fetch} [fetcher] */
export function createOwnershipApi(fetcher = fetch) {
  /** @param {string} url @param {RequestInit} [init] */
  async function call(url, init) {
    const response = await fetcher(url, init);
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new OwnershipError(body.error || `Falha (${response.status}).`, body.code || "ERROR", response.status);
    return body;
  }
  /** @param {string} id @param {string} action @param {Record<string, unknown>} body */
  const post = (id, action, body) => call(`/api/artifacts/${encodeURIComponent(id)}/${action}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  return {
    /** Registered artifacts of one owner and type, indexed by their registry source key. @returns {Promise<Map<string, ArtifactRef>>} */
    async listBySource(/** @type {string} */ owner, /** @type {string} */ type) {
      const body = await call(`/api/artifacts?owner=${encodeURIComponent(owner)}&type=${encodeURIComponent(type)}`);
      /** @type {Map<string, ArtifactRef>} */
      const map = new Map();
      for (const artifact of body.artifacts || []) if (artifact.sourceKey) map.set(artifact.sourceKey, artifact);
      return map;
    },
    preview: (/** @type {string} */ id, /** @type {string} */ destino, /** @type {"move"|"copy"} */ modo) => post(id, "preview", { destino, modo }),
    move: (/** @type {string} */ id, /** @type {string} */ destino) => post(id, "reassign", { destino, confirmado: true }),
    copy: (/** @type {string} */ id, /** @type {string} */ destino) => post(id, "copy", { destino }),
    undo: (/** @type {string} */ id, /** @type {number} */ logId) => post(id, "undo", { logId }),
    /** Destinations for the dialog: real projects first, then the personal workspace. @returns {Promise<{ list: Array<{ slug: string, titulo: string }>, personalSlug: string }>} */
    async destinations() {
      const state = await call("/api/state");
      const projects = (state.projects || []).map((/** @type {string} */ slug) => ({ slug, titulo: slug }));
      const personalSlug = state.personal ? state.personal.slug : "";
      return { list: state.personal ? [...projects, { slug: personalSlug, titulo: state.personal.titulo }] : projects, personalSlug };
    },
  };
}
