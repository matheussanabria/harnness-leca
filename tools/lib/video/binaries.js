// @ts-check
"use strict";
/**
 * Resolves the external programs of the recorded-video module (EP-27.02, ADR-021) without ever running a shell.
 * Order: environment variable, then ABSOLUTE PATH folders, then well-known install folders (winget does not refresh
 * the PATH of terminals that are already open). Same safety rule as tools/lib/bin.js: a relative PATH entry means
 * "the current folder", so it is ignored, and on Windows only `<name>.exe` is accepted (never a planted .cmd).
 * Everything that touches the machine comes in through `deps`, so the rules are tested without it.
 */
const fs = require("fs");
const path = require("path");
const os = require("os");
const { spawnSync } = require("child_process");

/** @typedef {{ found: boolean, path: string | null, source: "env" | "path" | "known" | null, problem?: string }} Resolved */
/** @typedef {{ env: Record<string, string | undefined>, exists: (p: string) => boolean, list: (dir: string) => string[], platform: string, home: string }} Deps */

/** @returns {Deps} */
function realDeps() {
  return {
    env: process.env,
    exists: (p) => { try { return fs.statSync(p).isFile(); } catch { return false; } },
    list: (dir) => { try { return fs.readdirSync(dir); } catch { return []; } },
    platform: process.platform,
    home: os.homedir(),
  };
}

/** @param {Deps} deps */
function pathDirs(deps) {
  const raw = String(deps.env.PATH || deps.env.Path || "");
  return raw.split(path.delimiter).map((d) => d.replace(/^"|"$/g, "")).filter((d) => d && path.isAbsolute(d));
}

/** @param {string} name @param {Deps} deps */
const exeName = (name, deps) => (deps.platform === "win32" ? `${name}.exe` : name);

/**
 * Folders where winget puts a program even when the PATH of this terminal was not refreshed: the Links folder
 * (portable aliases) and, for ffmpeg, the package folder `Packages/Gyan.FFmpeg_*` / `ffmpeg-*` / `bin`
 * (verified on 2026-11-25: winget adds that folder to the user PATH, which open terminals do not see).
 * @param {Deps} deps
 */
function knownDirs(deps) {
  if (deps.platform !== "win32") return [];
  const winget = path.join(deps.env.LOCALAPPDATA || path.join(deps.home, "AppData", "Local"), "Microsoft", "WinGet");
  const dirs = [path.join(winget, "Links")];
  const packages = path.join(winget, "Packages");
  for (const pkg of deps.list(packages).filter((n) => /^Gyan\.FFmpeg_/.test(n))) {
    const pkgDir = path.join(packages, pkg);
    for (const build of deps.list(pkgDir).filter((n) => /^ffmpeg-/.test(n))) dirs.push(path.join(pkgDir, build, "bin"));
  }
  return dirs;
}

/**
 * @param {{ name: string, envVar: string }} spec program name without extension and the variable that may hold its path
 * @param {Deps} [deps]
 * @returns {Resolved}
 */
function resolveBinary(spec, deps = realDeps()) {
  const fromEnv = deps.env[spec.envVar];
  if (fromEnv) {
    if (path.isAbsolute(fromEnv) && deps.exists(fromEnv)) return { found: true, path: fromEnv, source: "env" };
    return { found: false, path: null, source: "env", problem: `${spec.envVar} aponta para um arquivo que nao existe ou nao e um caminho absoluto` };
  }
  const file = exeName(spec.name, deps);
  for (const dir of pathDirs(deps)) if (deps.exists(path.join(dir, file))) return { found: true, path: path.join(dir, file), source: "path" };
  for (const dir of knownDirs(deps)) if (deps.exists(path.join(dir, file))) return { found: true, path: path.join(dir, file), source: "known" };
  return { found: false, path: null, source: null };
}

/** Folder of the isolated transcription environment, outside the repository. @param {Deps} deps */
function whisperHome(deps) {
  if (deps.platform === "win32") return path.join(deps.env.LOCALAPPDATA || path.join(deps.home, "AppData", "Local"), "harness-tools", "whisper-venv");
  return path.join(deps.home, ".harness-tools", "whisper-venv");
}

/**
 * Browser used for captions and motion: HARNESS_CHROME_PATH, the default Chrome, then Edge (does not launch it).
 * @param {Deps} [deps]
 * @returns {Resolved & { name?: string }}
 */
function resolveBrowser(deps = realDeps()) {
  const fromEnv = deps.env.HARNESS_CHROME_PATH;
  if (fromEnv) {
    return deps.exists(fromEnv) ? { found: true, path: fromEnv, source: "env", name: "custom" }
      : { found: false, path: null, source: "env", problem: "HARNESS_CHROME_PATH aponta para um arquivo que nao existe" };
  }
  const candidates = deps.platform === "win32"
    ? [["chrome", "C:/Program Files/Google/Chrome/Application/chrome.exe"], ["msedge", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"], ["msedge", "C:/Program Files/Microsoft/Edge/Application/msedge.exe"]]
    : [["chrome", "/usr/bin/google-chrome"], ["chromium", "/usr/bin/chromium"], ["chromium", "/usr/bin/chromium-browser"]];
  for (const [name, file] of candidates) if (deps.exists(file)) return { found: true, path: file, source: "known", name };
  return { found: false, path: null, source: null };
}

/**
 * Transcription engine: HARNESS_WHISPER_CMD (an executable) or the isolated Python environment, checked by importing
 * faster_whisper. `run` is injected so the check is tested without Python.
 * @param {Deps} [deps]
 * @param {(file: string, args: string[]) => { ok: boolean, output: string }} [run]
 * @returns {Resolved & { engine?: string }}
 */
function resolveWhisper(deps = realDeps(), run = runProgram) {
  const fromEnv = deps.env.HARNESS_WHISPER_CMD;
  if (fromEnv) {
    return path.isAbsolute(fromEnv) && deps.exists(fromEnv) ? { found: true, path: fromEnv, source: "env", engine: "custom" }
      : { found: false, path: null, source: "env", problem: "HARNESS_WHISPER_CMD aponta para um arquivo que nao existe ou nao e um caminho absoluto" };
  }
  const home = whisperHome(deps);
  const python = path.join(home, deps.platform === "win32" ? "Scripts" : "bin", exeName("python", deps));
  if (!deps.exists(python)) return { found: false, path: null, source: null };
  const probe = run(python, ["-c", "import faster_whisper; print(faster_whisper.__version__)"]);
  if (!probe.ok) return { found: false, path: python, source: "known", problem: "o ambiente existe, mas o faster-whisper nao importa (veja a versao do pacote av: use av<16)" };
  return { found: true, path: python, source: "known", engine: `faster-whisper ${probe.output.trim()}` };
}

/** First output line of `file args`, or ok:false. No shell, short timeout. @param {string} file @param {string[]} args */
function runProgram(file, args) {
  const r = spawnSync(file, args, { encoding: "utf8", windowsHide: true, shell: false, timeout: 20000 });
  return { ok: r.status === 0, output: String(r.stdout || r.stderr || "").trim().split(/\r?\n/)[0] || "" };
}

module.exports = { resolveBinary, resolveBrowser, resolveWhisper, runProgram, realDeps, whisperHome, pathDirs };
