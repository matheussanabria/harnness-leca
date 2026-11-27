// @ts-check
// Moves one chat between projects: the .md file, a tombstone in the source project (so the importers do not
// recreate it there) and, when a repository is given, the database conversation (messages and engine sessions
// follow the conversation id). Never overwrites: a name clash gets a numeric suffix.
const fs = require("fs");
const path = require("path");
const { SLUG, CHAT_FILE, shortIdOf } = require("./inventory");
const { markMoved, clearMoved } = require("./moved");

class MoveError extends Error {}

/** @param {string} dir @param {string} file free name inside dir: file, then file-2, file-3... */
function freeName(dir, file) {
  const stem = file.replace(/\.md$/i, "");
  let name = file;
  for (let n = 2; fs.existsSync(path.join(dir, name)); n += 1) name = `${stem}-${n}.md`;
  return name;
}

/**
 * @param {{ projectsDir: string, from: string, to: string, file: string, repo?: any, dryRun?: boolean }} opts
 * @returns {{ from: string, to: string, file: string, newFile: string, conversation: boolean }}
 */
function moveChat({ projectsDir, from, to, file, repo, dryRun = false }) {
  if (!SLUG.test(from) || !SLUG.test(to) || to === "_template") throw new MoveError("projeto inválido");
  if (from === to) throw new MoveError("origem e destino são o mesmo projeto");
  if (!CHAT_FILE.test(file)) throw new MoveError("nome de arquivo inválido");
  const fromDir = path.join(projectsDir, from, "chats");
  const toDir = path.join(projectsDir, to, "chats");
  const src = path.join(fromDir, file);
  if (!fs.existsSync(src)) throw new MoveError(`${from}/chats/${file} não existe`);
  if (!fs.existsSync(path.join(projectsDir, to))) throw new MoveError(`o projeto ${to} não existe`);

  const newFile = freeName(toDir, file);
  const result = { from, to, file, newFile, conversation: false };
  if (dryRun) return result;

  const shortId = shortIdOf(file, fs.readFileSync(src, "utf8").slice(0, 1500));
  fs.mkdirSync(toDir, { recursive: true });
  const row = repo ? repo.findByFile(from, file) : null;
  if (row) {
    repo.moveConversation(row.id, to, newFile); // throws before touching files if the target row exists
    result.conversation = true;
  }
  try {
    fs.renameSync(src, path.join(toDir, newFile));
  } catch (error) {
    if (row) repo.moveConversation(row.id, from, file);
    throw error;
  }
  markMoved(fromDir, shortId, to);
  clearMoved(toDir, shortId); // moving it back into a project that once lost it
  return result;
}

module.exports = { moveChat, MoveError };
