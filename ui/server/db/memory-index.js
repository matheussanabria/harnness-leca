// @ts-check
// Full-text index over memory files (EP-33.19). Derived data only: it lives in its own file, apart from the
// system of record, and can be deleted at any time. The caller passes the items it has just read from disk.
const fs = require("fs");
const path = require("path");
const { DatabaseSync } = require("node:sqlite");
const { ROOT } = require("../../../tools/lib/root");
const { applyPragmas } = require("./connection");

/** @typedef {{ file: string, scope: string, name: string, description: string, body: string }} IndexRow */

const indexPath = () => path.join(ROOT, "data", "memory-index.sqlite");

function open() {
  fs.mkdirSync(path.dirname(indexPath()), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(indexPath());
  try {
    applyPragmas(db);
    db.exec("CREATE VIRTUAL TABLE IF NOT EXISTS items USING fts5(file UNINDEXED, scope UNINDEXED, name, description, body, tokenize='unicode61 remove_diacritics 2')");
  } catch (error) {
    db.close();
    throw error;
  }
  return db;
}

/** Makes the rows of `scopes` equal to `rows`, writing only what changed. */
function sync(db, scopes, rows) {
  const marks = scopes.map(() => "?").join(",");
  const key = (r) => JSON.stringify([r.scope, r.name, r.description, r.body]);
  const wanted = new Map(rows.map((r) => [r.file, r]));
  db.exec("BEGIN IMMEDIATE");
  try {
    const drop = db.prepare("DELETE FROM items WHERE file = ?");
    for (const old of /** @type {any[]} */ (db.prepare(`SELECT * FROM items WHERE scope IN (${marks})`).all(...scopes))) {
      const next = wanted.get(old.file);
      if (next && key(next) === key(old)) wanted.delete(old.file);
      else drop.run(old.file);
    }
    const add = db.prepare("INSERT INTO items (file, scope, name, description, body) VALUES (?, ?, ?, ?, ?)");
    for (const r of wanted.values()) {
      drop.run(r.file);
      add.run(r.file, r.scope, r.name, r.description, r.body);
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

/** Every word must match, as a prefix. Quoting keeps user text out of the FTS query syntax. */
const toMatch = (text) => (String(text).match(/[\p{L}\p{N}]+/gu) || []).map((w) => `"${w}"*`).join(" ");

/**
 * Syncs the given scopes and returns the files that match, best first. Never looks outside `scopes`.
 * @param {{ scopes: string[], rows: IndexRow[], query: string }} p
 * @returns {string[]}
 */
function matchFiles({ scopes, rows, query }) {
  const db = open();
  try {
    sync(db, scopes, rows);
    const match = toMatch(query);
    if (!match) return [];
    const marks = scopes.map(() => "?").join(",");
    const found = db.prepare(`SELECT file FROM items WHERE items MATCH ? AND scope IN (${marks}) ORDER BY rank`).all(match, ...scopes);
    return found.map((r) => String(r.file));
  } finally {
    db.close();
  }
}

/** Deletes the index; the next search builds it again from the files. */
function removeIndex() {
  for (const suffix of ["", "-wal", "-shm"]) fs.rmSync(`${indexPath()}${suffix}`, { force: true });
}

module.exports = { indexPath, matchFiles, removeIndex };
