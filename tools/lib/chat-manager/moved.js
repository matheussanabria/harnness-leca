// @ts-check
// Tombstones of moved chats. The importers rebuild a chat from its source session into the project the source
// folder points at, so a chat moved by hand would come back on the next sync. Each project keeps
// chats/.moved.json (shortId -> destination); writeChat skips any file whose shortId is listed.
const fs = require("fs");
const path = require("path");

const FILE = ".moved.json";
const SLUG = /^[a-z0-9][a-z0-9_-]{0,59}$/i;

/** @param {string} chatsDir @returns {Record<string, { to: string, at: string }>} */
function readMoved(chatsDir) {
  try {
    const data = JSON.parse(fs.readFileSync(path.join(chatsDir, FILE), "utf8"));
    return data && typeof data === "object" ? data : {};
  } catch {
    return {};
  }
}

/** @param {string} chatsDir @param {string} shortId @param {string} to */
function markMoved(chatsDir, shortId, to) {
  const all = readMoved(chatsDir);
  all[shortId] = { to, at: new Date().toISOString() };
  fs.mkdirSync(chatsDir, { recursive: true });
  fs.writeFileSync(path.join(chatsDir, FILE), JSON.stringify(all, null, 2) + "\n");
}

/** @param {string} chatsDir @param {string} shortId */
function clearMoved(chatsDir, shortId) {
  const all = readMoved(chatsDir);
  if (!(shortId in all)) return;
  delete all[shortId];
  fs.writeFileSync(path.join(chatsDir, FILE), JSON.stringify(all, null, 2) + "\n");
}

/** @param {string} chatsDir @param {string} shortId */
const isMoved = (chatsDir, shortId) => Object.hasOwn(readMoved(chatsDir), shortId);

/**
 * The chats folder that should receive a chat now: follows the tombstones from project to project.
 * Returns the given folder when the chat never moved, and null when the trail is broken (invalid or missing
 * project, or a loop), so the caller writes nothing instead of recreating the chat in a wrong place.
 * @param {string} chatsDir <projects>/<slug>/chats @param {string} shortId @returns {string|null}
 */
function destinationOf(chatsDir, shortId) {
  const seen = new Set();
  let dir = chatsDir;
  while (isMoved(dir, shortId)) {
    seen.add(path.resolve(dir));
    const { to } = readMoved(dir)[shortId];
    if (!SLUG.test(String(to))) return null;
    const project = path.join(dir, "..", "..", to);
    dir = path.join(project, "chats");
    if (!fs.existsSync(project) || seen.has(path.resolve(dir))) return null;
  }
  return dir;
}

module.exports = { readMoved, markMoved, clearMoved, isMoved, destinationOf };
