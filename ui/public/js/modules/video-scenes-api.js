// @ts-check
// Calls of the scene editor (EP-30.22): read the scenes, edit one, narrate again. Errors come back as { ok: false, error }.

const JSON_HEADERS = { "Content-Type": "application/json" };

/** @param {{ slug: string, protoId: string }} where @param {string} [tail] */
const base = (where, tail = "") => `/api/project/${encodeURIComponent(where.slug)}/design/prototypes/${encodeURIComponent(where.protoId)}${tail}`;

/** @param {Response} res @returns {Promise<any>} the body, with a readable `error` when the call failed */
async function body(res) {
  const data = await res.json().catch(() => ({}));
  if (res.ok) return { ok: true, ...data };
  const detail = Array.isArray(data.errors) && data.errors.length ? ` ${data.errors.map((/** @type {any} */ e) => { const at = /^scenes\[(\d+)\]/.exec(e.path || ""); return `${at ? `Cena ${Number(at[1]) + 1}: ` : ""}${e.message}.`; }).join(" ")}` : "";
  return { ok: false, status: res.status, code: data.code, error: `${data.error || res.statusText}${detail}` };
}

/** @param {{ slug: string, protoId: string }} where */
export const loadScenes = (where) => fetch(base(where, "/video/scenes")).then(body);

/** @param {{ slug: string, protoId: string }} where @param {string} sceneId @param {string} rev @param {Record<string, unknown>} changes */
export const editScene = (where, sceneId, rev, changes) => fetch(base(where, `/video/scenes/${encodeURIComponent(sceneId)}`), {
  method: "PATCH", headers: JSON_HEADERS, body: JSON.stringify({ rev, changes }),
}).then(body);

/** @param {{ slug: string }} where @param {string} [tail] */
const project = (where, tail = "") => `/api/project/${encodeURIComponent(where.slug)}/design/video/components${tail}`;

/** @param {{ slug: string, protoId: string }} where @param {string} sceneId @param {number} block @param {string} name */
export const saveComponent = (where, sceneId, block, name) => fetch(project(where), { method: "POST", headers: JSON_HEADERS, body: JSON.stringify({ protoId: where.protoId, sceneId, block, name }) }).then(body);

/** @param {{ slug: string }} where @param {string} id @param {{ action: "rename" | "delete", name?: string }} change */
export const changeComponent = (where, id, change) => fetch(project(where, `/${encodeURIComponent(id)}`), { method: "POST", headers: JSON_HEADERS, body: JSON.stringify(change) }).then(body);

/** @param {{ slug: string, protoId: string }} where */
export const narrationStatus = (where) => fetch(base(where, "/narration")).then(body);

/** @param {{ slug: string, protoId: string }} where */
export const startNarration = (where) => fetch(base(where, "/narration"), { method: "POST", headers: JSON_HEADERS, body: "{}" }).then(body);
