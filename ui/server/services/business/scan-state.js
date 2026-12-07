// @ts-check
// Lifecycle of a scan job (EP-38.04). Same idea as the browser job state: one table of allowed moves, final states
// never change, and a scan left running by a dead process is recovered as failed with code `interrupted`.
const STATES = ["pending", "running", "completed", "partially_completed", "failed", "cancelled"];
const FINAL = new Set(["completed", "partially_completed", "failed", "cancelled"]);
const MOVES = {
  pending: ["running", "cancelled", "failed"],
  running: ["completed", "partially_completed", "failed", "cancelled"],
};

/**
 * @param {string} from
 * @param {string} to
 * @returns {boolean}
 */
function canMove(from, to) {
  const next = /** @type {Record<string, string[]>} */ (MOVES)[from];
  return Array.isArray(next) && next.includes(to);
}

module.exports = { STATES, FINAL, canMove };
