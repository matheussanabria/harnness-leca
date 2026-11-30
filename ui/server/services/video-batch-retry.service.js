// @ts-check
"use strict";
/**
 * Retry of a batch (EP-28.05): the clips that ended in `error` or `cancelled` run again as one new job over the
 * snapshot of the list that was approved; nothing is re-approved and the finished clips are left alone.
 */
const { readBatch } = require("./video-batch.service");
const { ClipsError } = require("./video-clips.service");

const RETRYABLE = new Set(["error", "cancelled"]);

/**
 * @param {string} dir @param {unknown} clipIds `undefined` means every clip that can be retried
 * @returns {{ source: string, clips: import("./video-batch.service").BatchClip[] }}
 */
function planRetry(dir, clipIds) {
  const doc = readBatch(dir);
  if (!doc) throw new ClipsError(400, "nothing_to_retry", "Nao ha lote para repetir.");
  if (clipIds !== undefined && (!Array.isArray(clipIds) || clipIds.some((id) => typeof id !== "string"))) throw new ClipsError(400, "invalid_clip_ids", "clipIds precisa ser uma lista de ids.");
  const known = new Set(doc.items.map((i) => i.clipId));
  const unknown = (clipIds || []).filter((id) => !known.has(id));
  if (unknown.length) throw new ClipsError(400, "unknown_clip", `Recorte desconhecido neste lote: ${String(unknown[0]).slice(0, 40)}.`);
  const wanted = clipIds ? new Set(clipIds) : null;
  const ids = new Set(doc.items.filter((i) => RETRYABLE.has(i.status) && (!wanted || wanted.has(i.clipId))).map((i) => i.clipId));
  if (!ids.size) throw new ClipsError(400, "nothing_to_retry", "Nenhum recorte com erro ou cancelado para gerar de novo.");
  if (!doc.snapshot) throw new ClipsError(409, "batch_no_snapshot", "Este lote nao guardou a lista aprovada. Aprove a lista de novo.");
  return { source: doc.snapshot.source, clips: doc.snapshot.clips.filter((c) => ids.has(c.id)) };
}

module.exports = { planRetry };
