// @ts-check
"use strict";
// Pure rules that keep the main checkout free for merges (EP-36.07). Shared by the pre-commit hook and the
// Claude Code PreToolUse hook; the lists live in config.json. An "allow" entry ending in "/" is a folder.
const config = require("./config.json");

/** @param {string} rel */
const normalize = (rel) => rel.replace(/\\/g, "/");

/** @param {string} rel path relative to the repository root */
function isAllowed(rel) {
  const p = normalize(rel);
  return config.allow.some((entry) => (entry.endsWith("/") ? p.startsWith(entry) : p === entry));
}

/** @param {Record<string, string | undefined>} env */
const isOverridden = (env) => env[config.override] === "1";

const HOW_TO = "Create a worktree: git worktree add .claude/worktrees/<slug> -b <branch>";
const EXCEPTION = `For a deliberate exception set ${config.override}=1.`;

/**
 * Problems of a commit. Merge commits are accepted: old branches may still bring lines of the frozen log.
 * @param {{ branch: string, merging: boolean, files: string[], addedTo: string[], env: Record<string, string | undefined> }} commit
 *   `files` is every staged path; `addedTo` the paths that gain lines.
 * @returns {string[]}
 */
function commitProblems({ branch, merging, files, addedTo, env }) {
  if (merging) return [];
  const problems = addedTo.map(normalize).filter((p) => config.frozen.includes(p))
    .map((p) => `${p}: frozen file; discard the new lines and register them again with node tools/exec-log.js add`);
  if (branch === config.branch && !isOverridden(env)) {
    for (const file of files.filter((f) => !isAllowed(f))) {
      problems.push(`${file}: code is not committed directly on ${config.branch}. ${HOW_TO}. ${EXCEPTION}`);
    }
  }
  return problems;
}

/**
 * Reason to refuse an agent edit, or null when it is allowed.
 * @param {{ rel: string, mainCheckout: boolean, ignored: boolean, merging: boolean, env: Record<string, string | undefined> }} edit
 */
function editRefusal({ rel, mainCheckout, ignored, merging, env }) {
  if (!mainCheckout || ignored || merging || isOverridden(env) || isAllowed(rel)) return null;
  return `${normalize(rel)} is in the main checkout, which stays free for merges. ${HOW_TO}, then edit the file there. ${EXCEPTION}`;
}

module.exports = { isAllowed, isOverridden, commitProblems, editRefusal };
