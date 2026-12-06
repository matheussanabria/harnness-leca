// @ts-check
"use strict";
// Git facts about the checkout that holds a path. Works for files and folders that do not exist yet.
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

/** git without the variables a hook exports, so the answer is about `cwd`. @param {string} cwd @param {string[]} args */
function git(cwd, args) {
  const env = { ...process.env };
  for (const name of ["GIT_DIR", "GIT_INDEX_FILE", "GIT_WORK_TREE", "GIT_PREFIX", "GIT_COMMON_DIR"]) delete env[name];
  return spawnSync("git", args, { cwd, encoding: "utf8", env });
}

/** @param {string} dir */
const real = (dir) => { const p = fs.realpathSync.native(dir); return process.platform === "win32" ? p.toLowerCase() : p; };

/** @param {string} target @returns {{ root: string, commonDir: string, mainCheckout: boolean, merging: boolean, rel: string, ignored: boolean } | null} */
function inspect(target) {
  let dir = path.resolve(target);
  const tail = [];
  while (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) {
    tail.unshift(path.basename(dir));
    if (path.dirname(dir) === dir) return null;
    dir = path.dirname(dir);
  }
  const out = git(dir, ["rev-parse", "--show-toplevel", "--git-dir", "--git-common-dir", "--show-prefix"]);
  if (out.status !== 0) return null;
  const [root, gitDir, common, prefix = ""] = out.stdout.split(/\r?\n/);
  const gitPath = real(path.resolve(dir, gitDir));
  const commonDir = real(path.resolve(dir, common));
  const rel = `${prefix}${tail.join("/")}`;
  return {
    root,
    commonDir,
    rel,
    mainCheckout: gitPath === commonDir,
    merging: fs.existsSync(path.join(gitPath, "MERGE_HEAD")),
    ignored: git(root, ["check-ignore", "-q", "--", rel]).status === 0,
  };
}

module.exports = { inspect, git };
