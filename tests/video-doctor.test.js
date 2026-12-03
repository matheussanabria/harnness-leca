// @ts-check
// EP-27.02: video doctor, binary resolution and the video folder convention (ADR-021).
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const { resolveBinary, resolveWhisper } = require("../tools/lib/video/binaries");
const { runChecks, allRequiredOk, formatChecks } = require("../tools/lib/video/doctor");
const { ensureVideoDirs, videoDir, resolveInside, VideoPathError, SUBDIRS } = require("../tools/lib/video/paths");

const ROOT = path.resolve(__dirname, "..");
const WIN = { platform: "win32", home: "C:/Users/x", env: /** @type {Record<string, string>} */ ({ LOCALAPPDATA: "C:/Users/x/AppData/Local" }) };

/** @param {string[]} files @param {Record<string, string>} [env] */
function machine(files, env = {}) {
  const set = new Set(files.map((f) => path.normalize(f)));
  /** Immediate children (files or folders) of a folder, derived from the fake file list. @param {string} dir */
  const list = (dir) => {
    const names = new Set();
    for (const file of set) {
      let current = file;
      while (path.dirname(current) !== current) {
        if (path.normalize(path.dirname(current)) === path.normalize(dir)) names.add(path.basename(current));
        current = path.dirname(current);
      }
    }
    return [...names];
  };
  return { ...WIN, env: { ...WIN.env, ...env }, exists: (/** @type {string} */ p) => set.has(path.normalize(p)), list };
}

// These cases model Windows machines with C:/ paths, so they only run on Windows.
const WIN_ONLY = { skip: process.platform !== "win32" && "Windows-style paths" };
const FFMPEG = { name: "ffmpeg", envVar: "HARNESS_FFMPEG_PATH" };
const LINKS = "C:/Users/x/AppData/Local/Microsoft/WinGet/Links";
const GYAN = "C:/Users/x/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-9.1-full_build/bin";

test("CP-01: the environment variable wins and an invalid value does not fall back to PATH", WIN_ONLY, () => {
  const good = resolveBinary(FFMPEG, machine(["D:/tools/ffmpeg.exe", "C:/bin/ffmpeg.exe"], { HARNESS_FFMPEG_PATH: "D:/tools/ffmpeg.exe", PATH: "C:/bin" }));
  assert.deepEqual([good.found, good.path, good.source], [true, "D:/tools/ffmpeg.exe", "env"]);
  const bad = resolveBinary(FFMPEG, machine(["C:/bin/ffmpeg.exe"], { HARNESS_FFMPEG_PATH: "D:/missing/ffmpeg.exe", PATH: "C:/bin" }));
  assert.equal(bad.found, false);
  assert.match(String(bad.problem), /HARNESS_FFMPEG_PATH/);
});

test("CP-02: PATH only counts with absolute folders and, on Windows, only .exe", WIN_ONLY, () => {
  const m = machine(["C:/bin/ffmpeg.cmd", "ffmpeg.exe", "tools/ffmpeg.exe"], { PATH: `.${path.delimiter}tools${path.delimiter}C:/bin` });
  assert.equal(resolveBinary(FFMPEG, m).found, false);
  const ok = resolveBinary(FFMPEG, machine(["C:/bin/ffmpeg.exe"], { PATH: `.${path.delimiter}C:/bin` }));
  assert.deepEqual([ok.found, ok.source], [true, "path"]);
});

test("CP-03: the winget folders are used when the PATH of this terminal was not refreshed", WIN_ONLY, () => {
  const gyan = resolveBinary(FFMPEG, machine([`${GYAN}/ffmpeg.exe`], { PATH: "C:/other" }));
  assert.deepEqual([gyan.found, gyan.path, gyan.source], [true, path.join(GYAN, "ffmpeg.exe"), "known"]);
  const links = resolveBinary({ name: "yt-dlp", envVar: "HARNESS_YTDLP_PATH" }, machine([`${LINKS}/yt-dlp.exe`], { PATH: "C:/other" }));
  assert.deepEqual([links.found, links.source], [true, "known"]);
  const other = resolveBinary(FFMPEG, machine(["C:/Users/x/AppData/Local/Microsoft/WinGet/Packages/Other.Pkg_x/ffmpeg-1/bin/ffmpeg.exe"], { PATH: "" }));
  assert.equal(other.found, false);
});

test("CP-04: a missing item shows how to fix it and an optional one does not fail the doctor", WIN_ONLY, () => {
  const m = machine(["C:/Program Files/Google/Chrome/Application/chrome.exe", `${LINKS}/ffprobe.exe`], { PATH: "" });
  const checks = runChecks({ deps: m, run: () => ({ ok: true, output: "ok" }) });
  const by = Object.fromEntries(checks.map((c) => [c.id, c]));
  assert.equal(by.ffmpeg.ok, false);
  assert.match(by.ffmpeg.hint, /winget install --id Gyan\.FFmpeg/);
  assert.equal(by.ytdlp.required, false);
  assert.equal(by.ytdlp.ok, false);
  assert.equal(allRequiredOk(checks), false);
  const onlyOptionalMissing = runChecks({
    deps: machine(["C:/Program Files/Google/Chrome/Application/chrome.exe", `${LINKS}/ffmpeg.exe`, `${LINKS}/ffprobe.exe`, "C:/Users/x/AppData/Local/harness-tools/whisper-venv/Scripts/python.exe"], { PATH: "" }),
    run: () => ({ ok: true, output: "1.2.1" }),
  });
  assert.equal(allRequiredOk(onlyOptionalMissing), true);
  assert.match(formatChecks(checks), /AUSENTE .*ffmpeg/);
});

test("CP-36: missing voice engines are listed as optional and do not fail the doctor", WIN_ONLY, () => {
  const required = ["C:/Program Files/Google/Chrome/Application/chrome.exe", `${LINKS}/ffmpeg.exe`, `${LINKS}/ffprobe.exe`, "C:/Users/x/AppData/Local/harness-tools/whisper-venv/Scripts/python.exe"];
  const run = () => ({ ok: true, output: "1.2.1" });
  const without = runChecks({ deps: machine(required, { PATH: "" }), run });
  for (const id of ["piper", "kokoro"]) {
    const c = without.find((x) => x.id === id);
    assert.deepEqual([c?.required, c?.ok], [false, false]);
    assert.match(String(c?.hint), /HARNESS_VOICE_PY/);
  }
  assert.equal(allRequiredOk(without), true);
  assert.match(formatChecks(without), /opcional Piper/);
  const tools = "C:/Users/x/AppData/Local/harness-tools";
  const withPiper = runChecks({ deps: machine([...required, `${tools}/voice-venv/Scripts/python.exe`, `${tools}/voices/piper/pt_BR-faber-medium.onnx`], { PATH: "" }), run });
  assert.equal(withPiper.find((x) => x.id === "piper")?.ok, true);
});

test("CP-05: folders with space and accent are created on demand and never wiped", () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "vídeo teste "));
  try {
    fs.mkdirSync(path.join(base, "meu-projeto"));
    const first = ensureVideoDirs(base, "meu-projeto", "reel-01");
    assert.equal(first.created, true);
    for (const sub of SUBDIRS) assert.ok(fs.statSync(path.join(first.dir, sub)).isDirectory(), sub);
    fs.writeFileSync(path.join(first.dir, "bruto", "a.mp4"), "x");
    const second = ensureVideoDirs(base, "meu-projeto", "reel-01");
    assert.equal(second.created, false);
    assert.ok(fs.existsSync(path.join(first.dir, "bruto", "a.mp4")));
    assert.equal(resolveInside(first.dir, "bruto/a.mp4"), path.join(first.dir, "bruto", "a.mp4"));
    assert.throws(() => ensureVideoDirs(base, "nao-existe", "reel-01"), (e) => e instanceof VideoPathError && e.code === "project_not_found");
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
});

test("CP-06: names and paths that leave the folder are rejected", () => {
  for (const bad of ["..", "a/b", "a\\b", "", "-x", "a".repeat(65), "c:"]) {
    assert.throws(() => videoDir("/p", bad, "ok"), (e) => e instanceof VideoPathError && e.code === "invalid_name", `slug ${bad}`);
    assert.throws(() => videoDir("/p", "ok", bad), (e) => e instanceof VideoPathError && e.code === "invalid_name", `id ${bad}`);
  }
  for (const bad of ["../x", "a/../../x", "/etc/x", "C:/x", "a\\b", "a//b", "./a", ""]) {
    assert.throws(() => resolveInside("/p/ok/video/v", bad), (e) => e instanceof VideoPathError && e.code === "invalid_path", `path ${bad}`);
  }
});

test("CP-07: the doctor never installs anything: only version probes and the faster-whisper import", WIN_ONLY, () => {
  /** @type {string[][]} */ const calls = [];
  const m = machine(["C:/Program Files/Google/Chrome/Application/chrome.exe", `${LINKS}/ffmpeg.exe`, `${LINKS}/ffprobe.exe`, `${LINKS}/yt-dlp.exe`, "C:/Users/x/AppData/Local/harness-tools/whisper-venv/Scripts/python.exe"], { PATH: "" });
  runChecks({ deps: m, run: (file, args) => { calls.push([file, ...args]); return { ok: true, output: "v" }; } });
  assert.ok(calls.length >= 3);
  for (const [, ...args] of calls) assert.ok(args[0] === "-version" || (args[0] === "-c" && /^import faster_whisper/.test(args[1])), args.join(" "));
  for (const file of ["tools/lib/video/binaries.js", "tools/lib/video/doctor.js", "tools/video-doctor.js", "tools/lib/video/paths.js"]) {
    const code = fs.readFileSync(path.join(ROOT, file), "utf8").replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
    assert.doesNotMatch(code, /shell:\s*true|\bexec(Sync)?\s*\(|child_process["']\)\.exec\b/, file);
  }
});

test("CP-08: a broken transcription environment points to the av package", WIN_ONLY, () => {
  const python = "C:/Users/x/AppData/Local/harness-tools/whisper-venv/Scripts/python.exe";
  const r = resolveWhisper(machine([python], { PATH: "" }), () => ({ ok: false, output: "TypeError" }));
  assert.equal(r.found, false);
  assert.match(String(r.problem), /av<16/);
  const missing = resolveWhisper(machine([], { PATH: "" }), () => ({ ok: true, output: "" }));
  assert.deepEqual([missing.found, missing.problem], [false, undefined]);
});

test("CP-09: the command line prints JSON and an exit code that matches the required items", () => {
  const r = spawnSync(process.execPath, [path.join(ROOT, "tools", "video-doctor.js"), "--json"], { encoding: "utf8", windowsHide: true });
  const report = JSON.parse(r.stdout);
  assert.deepEqual(report.checks.map((/** @type {{ id: string }} */ c) => c.id), ["browser", "ffmpeg", "ffprobe", "ytdlp", "whisper", "piper", "kokoro"]);
  assert.equal(r.status, report.ok ? 0 : 1);
  assert.equal(report.ok, report.checks.filter((/** @type {{ required: boolean }} */ c) => c.required).every((/** @type {{ ok: boolean }} */ c) => c.ok));
});
