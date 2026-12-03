// @ts-check
"use strict";
/**
 * Checks of the video doctor (EP-27.02): what the recorded-video module needs and how to get it. It only reports:
 * the hints are text for the user, nothing is downloaded or installed. Version probes run the program with a fixed
 * argument vector and no shell.
 */
const { resolveBinary, resolveBrowser, resolveWhisper, runProgram, realDeps } = require("./binaries");
const { availability, DEFAULT_VOICE } = require("../../../ui/server/services/video-voice-engines/python-engine");

/** @typedef {{ id: string, label: string, required: boolean, ok: boolean, detail: string, hint: string }} Check */

const HINTS = {
  browser: "Instale o Google Chrome ou o Microsoft Edge, ou defina HARNESS_CHROME_PATH com o caminho do executavel.",
  ffmpeg: "Instale com: winget install --id Gyan.FFmpeg --source winget (depois abra um terminal novo), ou defina HARNESS_FFMPEG_PATH.",
  ffprobe: "O ffprobe vem junto com o ffmpeg; defina HARNESS_FFPROBE_PATH se estiver em outra pasta.",
  whisper: "Crie um ambiente Python 3.12 isolado com faster-whisper (e av<16) e aponte HARNESS_WHISPER_CMD, ou use o ambiente padrao em harness-tools/whisper-venv.",
  voice: "Opcional, sem ela a narracao usa a voz do Windows: instale em um ambiente Python isolado (harness-tools/voice-venv, ou HARNESS_VOICE_PY) e coloque os modelos em harness-tools/voices (ou HARNESS_VOICE_DIR). Passos em docs/features/video-do-zero/motion-2/vozes-spike.md.",
  ytdlp: "Opcional, so para baixar referencias que voce pode usar: winget install --id yt-dlp.yt-dlp, ou defina HARNESS_YTDLP_PATH.",
};

/** @param {import("./binaries").Resolved} r @param {string} fallback */
const detailOf = (r, fallback) => (r.problem ? r.problem : r.found ? `${r.path} (${r.source})` : fallback);

/**
 * @param {{ deps?: import("./binaries").Deps, run?: (file: string, args: string[]) => { ok: boolean, output: string } }} [options]
 * @returns {Check[]}
 */
function runChecks(options = {}) {
  const deps = options.deps || realDeps();
  const run = options.run || runProgram;
  /** @type {Check[]} */ const checks = [];

  const browser = resolveBrowser(deps);
  checks.push({ id: "browser", label: "Chrome ou Edge (legendas e render de telas)", required: true, ok: browser.found, detail: detailOf(browser, "nao encontrado"), hint: browser.found ? "" : HINTS.browser });

  for (const [id, name, envVar, label, required] of /** @type {[string, string, string, string, boolean][]} */ ([
    ["ffmpeg", "ffmpeg", "HARNESS_FFMPEG_PATH", "ffmpeg (corte, composicao e audio)", true],
    ["ffprobe", "ffprobe", "HARNESS_FFPROBE_PATH", "ffprobe (sonda de midia)", true],
    ["ytdlp", "yt-dlp", "HARNESS_YTDLP_PATH", "yt-dlp (referencias, opcional)", false],
  ])) {
    const r = resolveBinary({ name, envVar }, deps);
    let detail = detailOf(r, "nao encontrado");
    if (r.found && r.path && id !== "ytdlp") {
      const v = run(r.path, ["-version"]);
      detail += v.ok ? ` - ${v.output.slice(0, 60)}` : " - nao respondeu a -version";
    }
    checks.push({ id, label, required, ok: r.found, detail, hint: r.found ? "" : HINTS[/** @type {"ffmpeg"} */ (id)] });
  }

  const whisper = resolveWhisper(deps, run);
  checks.push({ id: "whisper", label: "Motor de transcricao (faster-whisper)", required: true, ok: whisper.found, detail: whisper.found ? `${whisper.engine} em ${whisper.path}` : detailOf(whisper, "nao encontrado"), hint: whisper.found ? "" : HINTS.whisper });

  // Only looks at files: Python is never started here.
  for (const [engine, label] of /** @type {["piper" | "kokoro", string][]} */ ([["piper", "Piper (voz padrao da narracao, opcional)"], ["kokoro", "Kokoro (voz, opcional)"]])) {
    const a = availability(engine, DEFAULT_VOICE[engine], deps);
    checks.push({ id: engine, label, required: false, ok: a.ok, detail: a.ok ? `${DEFAULT_VOICE[engine]} instalada` : String(a.problem), hint: a.ok ? "" : HINTS.voice });
  }
  return checks;
}

/** @param {Check[]} checks */
const allRequiredOk = (checks) => checks.filter((c) => c.required).every((c) => c.ok);

/** @param {Check[]} checks */
function formatChecks(checks) {
  const lines = checks.map((c) => `${c.ok ? "OK      " : c.required ? "AUSENTE " : "opcional"} ${c.label}\n         ${c.detail}${c.hint ? `\n         -> ${c.hint}` : ""}`);
  lines.push("", allRequiredOk(checks) ? "Tudo o que e obrigatorio esta pronto." : "Faltam itens obrigatorios. O doctor so informa: nada foi instalado.");
  return lines.join("\n");
}

module.exports = { runChecks, allRequiredOk, formatChecks, HINTS };
