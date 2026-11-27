// @ts-check
// Tombstones of moved chats. The importers rebuild a chat from its source session into the project the source
// folder points at, so a chat moved by hand would come back on the next sync. Each project keeps
// chats/.moved.json (shortId -> destination); writeChat skips any file whose shortId is listed.
const fs = require("fs");
const path = require("path");

const FILE = ".moved.json";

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

module.exports = { readMoved, markMoved, clearMoved, isMoved };
