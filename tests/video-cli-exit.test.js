// @ts-check
// Exit codes of the video CLIs: a failed run must exit non-zero, so a script can tell it failed.
// The cases fail fast: the engine is an existing absolute path and the project root is a temp folder, so
// no ffmpeg, ffprobe or model is needed and nothing is downloaded.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const ROOT = path.join(__dirname, "..");

/**
 * Runs one CLI with arguments in an array (no shell). The engine variable points to an existing absolute file,
 * so the engine is "found" and the CLI reaches its own validation.
 * @param {string} script file name inside tools/
 * @param {string[]} args
 */
function runCli(script, args) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "video-cli-exit-"));
  try {
    return spawnSync(process.execPath, [path.join(ROOT, "tools", script), ...args], {
      encoding: "utf8",
      windowsHide: true,
      timeout: 60000,
      env: { ...process.env, HARNESS_PROJECTS_DIR: base, HARNESS_WHISPER_CMD: process.execPath },
    });
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
}

test("CP-01: transcription without arguments is a usage error (exit 2)", () => {
  const r = runCli("video-transcribe.js", []);
  assert.equal(r.status, 2, r.stderr);
  assert.match(r.stderr, /^Uso: /);
});

test("CP-02: transcription with an invalid model fails with the coded error and a non-zero exit", () => {
  const r = runCli("video-transcribe.js", ["p", "v", "bruto/a.mp4", "--model", "nope"]);
  assert.equal(r.status, 1, r.stderr);
  assert.match(r.stderr, /^invalid_model: /);
});

test("CP-03: transcription of a missing source fails with the coded error and a non-zero exit", () => {
  const r = runCli("video-transcribe.js", ["p", "v", "bruto/nao-existe.mp4"]);
  assert.equal(r.status, 1, r.stderr);
  assert.match(r.stderr, /^file_not_found: /);
});

test("CP-04: render of a missing video fails with a non-zero exit (same rule as the transcription CLI)", () => {
  const r = runCli("video-render.js", ["p", "v", "--source", "bruto/nao-existe.mp4", "--style", "yellow"]);
  assert.equal(r.status, 1, r.stderr);
  assert.match(r.stderr, /file_not_found: /);
});
