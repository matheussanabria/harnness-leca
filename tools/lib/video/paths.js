// @ts-check
"use strict";
/**
 * Folder convention of a recorded video (EP-27.02, ADR-021): projects/<slug>/video/<id>/{bruto,referencias,imagens,
 * trabalho,saida}. Names are validated and joined by one function, so no id or relative path can leave the folder.
 * The project folder may contain spaces and accents; only the slug and the id are restricted.
 */
const fs = require("fs");
const path = require("path");

const SUBDIRS = ["bruto", "referencias", "imagens", "trabalho", "saida"];
const NAME_RE = /^[a-z0-9][a-z0-9_-]{0,63}$/i;

class VideoPathError extends Error {
  /** @param {string} code @param {string} message */
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

/** @param {string} value @param {string} what */
function assertName(value, what) {
  if (typeof value !== "string" || !NAME_RE.test(value)) {
    throw new VideoPathError("invalid_name", `${what} deve ter 1 a 64 letras, numeros, "-" ou "_" e comecar por letra ou numero.`);
  }
  return value;
}

/**
 * Folder that holds the projects: HARNESS_PROJECTS_DIR (the same variable the server reads, needed in git worktrees,
 * which have no projects/ folder) or `<repository>/projects`.
 * @param {string} repoRoot @param {Record<string, string | undefined>} [env]
 */
function projectsRoot(repoRoot, env = process.env) {
  return env.HARNESS_PROJECTS_DIR ? path.resolve(env.HARNESS_PROJECTS_DIR) : path.join(repoRoot, "projects");
}

/**
 * Absolute folder of one video. Does not create it.
 * @param {string} projectsRoot absolute folder that holds the projects
 * @param {string} slug @param {string} id
 */
function videoDir(projectsRoot, slug, id) {
  assertName(slug, "O projeto");
  assertName(id, "O id do video");
  return path.join(projectsRoot, slug, "video", id);
}

/**
 * Joins a path relative to the video folder (as stored in video-edit@1) and refuses anything that leaves it.
 * @param {string} dir absolute folder of the video @param {string} relative forward-slash path, e.g. "bruto/a.mp4"
 */
function resolveInside(dir, relative) {
  if (typeof relative !== "string" || !relative || relative.includes("\u0000") || relative.includes("\\") || path.isAbsolute(relative) || /^[a-zA-Z]:/.test(relative)) {
    throw new VideoPathError("invalid_path", "O caminho precisa ser relativo a pasta do video, com barras normais.");
  }
  if (relative.split("/").some((s) => s === "" || s === "." || s === "..")) {
    throw new VideoPathError("invalid_path", 'O caminho nao pode ter segmentos vazios, "." ou "..".');
  }
  const full = path.join(dir, ...relative.split("/"));
  if (!full.startsWith(dir + path.sep)) throw new VideoPathError("invalid_path", "O caminho sai da pasta do video.");
  return full;
}

/**
 * Creates the folder and its five subfolders on demand (an existing video keeps its files).
 * @param {string} projectsRoot @param {string} slug @param {string} id
 * @returns {{ dir: string, created: boolean }}
 */
function ensureVideoDirs(projectsRoot, slug, id) {
  const projectDir = path.join(projectsRoot, assertName(slug, "O projeto"));
  if (!fs.existsSync(projectDir)) throw new VideoPathError("project_not_found", `Projeto '${slug}' nao encontrado.`);
  const dir = videoDir(projectsRoot, slug, id);
  const created = !fs.existsSync(dir);
  for (const sub of SUBDIRS) fs.mkdirSync(path.join(dir, sub), { recursive: true });
  return { dir, created };
}

module.exports = { SUBDIRS, VideoPathError, projectsRoot, videoDir, resolveInside, ensureVideoDirs, assertName };
