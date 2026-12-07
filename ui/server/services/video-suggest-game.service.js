// @ts-check
"use strict";
/**
 * EP-35.06: game profiles for the clip suggestion. A profile is a folder `knowledge/video-intelligence/games/<id>/`
 * with `GAME_PROFILE.md` (frontmatter `id`, `name`), `TRIGGER_CATALOG.md` (sections "## 3.n Name") and
 * `EDITORIAL_RULES.md`. The list only carries id and name, never a path.
 */
const fs = require("fs");
const path = require("path");
const { ROOT } = require("../../../tools/lib/root");

const ID_RE = /^[a-z0-9][a-z0-9-]{0,39}$/;
const MAX_FILE_CHARS = 20000;

/** @typedef {{ id: string, name: string, catalog: string, rules: string, categories: Map<string, string> }} GameProfile */

const gamesDir = () => path.join(ROOT, "knowledge", "video-intelligence", "games");

/** @param {string} file @returns {string} text of the file, empty when it cannot be read */
function readText(file) {
  try { return fs.readFileSync(file, "utf8").slice(0, MAX_FILE_CHARS); } catch { return ""; }
}

/** @param {string} text @returns {Record<string, string>} the frontmatter keys, one line each */
function frontmatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  /** @type {Record<string, string>} */ const out = {};
  for (const line of (m?.[1] ?? "").split(/\r?\n/)) {
    const kv = /^([a-z_]+):\s*(.+?)\s*$/.exec(line);
    if (kv) out[kv[1]] = kv[2];
  }
  return out;
}

/** @param {string} catalog @returns {Map<string, string>} "3.7" -> "3.7 Missoes e narrativa" */
function catalogCategories(catalog) {
  /** @type {Map<string, string>} */ const out = new Map();
  for (const m of catalog.matchAll(/^##\s+(\d+\.\d+)\s+(.+?)\s*$/gm)) out.set(m[1], `${m[1]} ${m[2]}`);
  return out;
}

/** @param {string} [dir] @returns {{ id: string, name: string }[]} the games that have a profile */
function listGames(dir = gamesDir()) {
  let names = [];
  try { names = fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory() && ID_RE.test(d.name)).map((d) => d.name).sort(); } catch { return []; }
  return names.flatMap((id) => {
    const fm = frontmatter(readText(path.join(dir, id, "GAME_PROFILE.md")));
    return fm.id === id && fm.name ? [{ id, name: fm.name.slice(0, 80) }] : [];
  });
}

/** @param {string} id @param {string} [dir] @returns {GameProfile | null} null when the game has no usable profile */
function loadGame(id, dir = gamesDir()) {
  const game = ID_RE.test(id) ? listGames(dir).find((g) => g.id === id) : undefined;
  if (!game) return null;
  const catalog = readText(path.join(dir, id, "TRIGGER_CATALOG.md"));
  const categories = catalogCategories(catalog);
  if (!categories.size) return null;
  return { ...game, catalog, rules: readText(path.join(dir, id, "EDITORIAL_RULES.md")), categories };
}

module.exports = { listGames, loadGame, catalogCategories, ID_RE };
