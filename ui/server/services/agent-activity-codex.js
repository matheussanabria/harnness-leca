// @ts-check
// Codex activity: rollout files under ~/.codex/sessions/YYYY/MM/DD touched in the recent window. Read-only.
const fs = require("fs");
const os = require("os");
const path = require("path");

const CODEX_SESSIONS = path.join(os.homedir(), ".codex", "sessions");
const CODEX_WINDOW_MS = 30 * 60 * 1000;

/** @param {number} ms @returns {string[]} date directory parts "YYYY/MM/DD" for the local day of ms */
function dayParts(ms) {
  const d = new Date(ms);
  const p2 = (/** @type {number} */ n) => String(n).padStart(2, "0");
  return [String(d.getFullYear()), p2(d.getMonth() + 1), p2(d.getDate())];
}

/**
 * Counts Codex sessions updated inside the window. Looks at today and the day before only (crossing midnight).
 * @param {string} sessionsDir
 * @param {number} now
 * @returns {number}
 */
function countCodexActive(sessionsDir, now) {
  let count = 0;
  for (const ms of [now, now - 24 * 60 * 60 * 1000]) {
    const dir = path.join(sessionsDir, ...dayParts(ms));
    let names = [];
    try { names = fs.readdirSync(dir); } catch { continue; }
    for (const name of names) {
      if (!/^rollout-.*\.jsonl$/.test(name)) continue;
      try {
        if (now - fs.statSync(path.join(dir, name)).mtimeMs <= CODEX_WINDOW_MS) count += 1;
      } catch { /* file vanished between readdir and stat */ }
    }
  }
  return count;
}

module.exports = { countCodexActive, CODEX_SESSIONS };
