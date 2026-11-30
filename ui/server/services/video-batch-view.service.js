// @ts-check
"use strict";
/**
 * What the panel gets of a batch (EP-28.05): the state file without the approved snapshot, plus a computed `approved`
 * per item (is the file on disk exactly the one a person approved; never stored in lote.json).
 */
const { isApproved } = require("./video-approval.service");

/** @param {string} dir @param {import("./video-batch.service").BatchDoc | null} doc */
function batchView(dir, doc) {
  if (!doc) return null;
  const { snapshot: _snapshot, items, ...rest } = doc;
  return { ...rest, items: items.map((item) => ({ ...item, approved: item.status === "done" && !!item.output && isApproved(dir, item.output) })) };
}

module.exports = { batchView };
