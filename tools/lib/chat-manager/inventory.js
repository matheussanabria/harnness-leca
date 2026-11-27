// @ts-check
// Reads the chat files of the projects: one cheap header read per file, plus an opening excerpt on demand.
const fs = require("fs");
const path = require("path");
const { readMeta } = require("../chat-format");

const SLUG = /^[a-z0-9][a-z0-9_-]{0,59}$/i;
const CHAT_FILE = /^[\w.-]{1,200}\.md$/;

/** @typedef {{ project: string, file: string, title: string, agent: string, origin: string, start: string, end: string, bytes: number }} ChatInfo */

/** @param {string} projectsDir @returns {string[]} project slugs that have a chats folder (template excluded) */
function listProjects(projectsDir) {
  if (!fs.existsSync(projectsDir)) return [];
  return fs.readdirSync(projectsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name !== "_template" && SLUG.test(d.name))
    .map((d) => d.name);
}

/** @param {string} projectsDir @param {string} slug @returns {ChatInfo[]} newest first */
function listChats(projectsDir, slug) {
  const dir = path.join(projectsDir, slug, "chats");
  if (!SLUG.test(slug) || !fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => CHAT_FILE.test(f)).map((file) => {
    const full = path.join(dir, file);
    const head = fs.readFileSync(full, "utf8").slice(0, 1500);
    const get = readMeta(head);
    return {
      project: slug, file, title: get("titulo") || file, agent: get("agente") || "", origin: get("origem") || "",
      start: get("inicio") || "", end: get("fim") || "", bytes: fs.statSync(full).size,
    };
  }).sort((a, b) => (b.end || b.start).localeCompare(a.end || a.start));
}

/** Opening of the conversation body (first user turns), for scoring. @param {string} projectsDir @param {string} slug @param {string} file */
function excerpt(projectsDir, slug, file, max = 6000) {
  const raw = fs.readFileSync(path.join(projectsDir, slug, "chats", file), "utf8");
  return raw.slice(0, max);
}

/**
 * The short id the importers key a chat by (first 8 chars of the session id, as written in the file name).
 * Prefers the header's `sessao`; falls back to the trailing -<8 chars> of the name.
 * @param {string} file @param {string} [head] the file's header text
 */
function shortIdOf(file, head) {
  const session = head ? readMeta(head)("sessao") : "";
  const slug = String(session || "").toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-|-$/g, "");
  if (slug) return slug.slice(0, 8);
  return (file.match(/-([a-z0-9]{8})(?:-[a-z]+(?:-\d+)?)?\.md$/i) || [])[1] || file.replace(/\.md$/i, "");
}

module.exports = { SLUG, CHAT_FILE, listProjects, listChats, excerpt, shortIdOf };
