// @ts-check
// Calls of the audio panel (EP-30.26): read the tracks, save the settings, change the effects of a scene, hear the mix.
// Errors come back as { ok: false, error }.
import { editScene } from "./video-scenes-api.js";

const JSON_HEADERS = { "Content-Type": "application/json" };

/** @param {{ slug: string, protoId: string }} where @param {string} [tail] */
const base = (where, tail = "") => `/api/project/${encodeURIComponent(where.slug)}/design/prototypes/${encodeURIComponent(where.protoId)}/video/audio${tail}`;

/** @param {Response} res @returns {Promise<any>} */
async function body(res) {
  const data = await res.json().catch(() => ({}));
  if (res.ok) return { ok: true, ...data };
  return { ok: false, status: res.status, code: data.code, error: data.error || res.statusText, fields: data.fields || [] };
}

/** @param {{ slug: string, protoId: string }} where */
export const loadAudio = (where) => fetch(base(where)).then(body);

/** @param {{ slug: string, protoId: string }} where @param {Record<string, unknown>} settings only what changed */
export const saveAudio = (where, settings) => fetch(base(where), { method: "POST", headers: JSON_HEADERS, body: JSON.stringify(settings) }).then(body);

/** Replaces the effects of a scene. @param {{ slug: string, protoId: string }} where @param {string} sceneId @param {string} rev @param {{ name: string, at: number | string }[]} sfx */
export const saveSfx = (where, sceneId, rev, sfx) => editScene(where, sceneId, rev, { sfx });

/** @param {{ slug: string, protoId: string }} where @returns {Promise<{ ok: true, blob: Blob, mix: any } | { ok: false, error: string }>} the mix the export would encode */
export async function listenMix(where) {
  const res = await fetch(base(where, "/listen"), { method: "POST", headers: JSON_HEADERS, body: "{}" });
  if (!res.ok) { const data = await res.json().catch(() => ({})); return { ok: false, error: data.error || res.statusText }; }
  let mix = {};
  try { mix = JSON.parse(decodeURIComponent(res.headers.get("X-Mix") || "{}")); } catch { /* the header is only a summary */ }
  return { ok: true, blob: await res.blob(), mix };
}
