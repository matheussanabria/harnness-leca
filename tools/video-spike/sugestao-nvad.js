// @ts-check
"use strict";
/**
 * EP-28.10 round 2: re-transcribes ONLY the top reaction windows (60 s) WITHOUT the voice filter (--no-vad), with the
 * existing tools/lib/video/transcribe_worker.py, to catch shouted words the VAD dropped. Local only, nothing is sent out.
 * Output: rodada-2/nvad.json = [{ startS, endS, words: [{ text, startMs, endMs }], text }].
 * Usage: node sugestao-nvad.js [count=20] [budgetMin=10]
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const { WORK, writeOut2, loadReactions, fmt } = require("./sugestao-r2-common");

const RATE = 16000;
const WIN_S = 60;
const python = path.join(process.env.LOCALAPPDATA || "", "harness-tools", "whisper-venv", "Scripts", "python.exe");
const worker = path.resolve(__dirname, "..", "lib", "video", "transcribe_worker.py");

/** Ranking used by every round-2 consumer. */
const eventScore = (e) => e.jumpDb + (e.shoutLike ? 3 : 0) + Math.min(e.durS, 10) * 0.5;

/** Writes a 16 kHz mono 16-bit WAV with the samples of [startS, startS + WIN_S) of the source. */
function cutWav(src, startS, dest) {
  const fd = fs.openSync(src, "r");
  try {
    const head = Buffer.alloc(4096);
    fs.readSync(fd, head, 0, 4096, 0);
    const base = head.indexOf("data") + 8;
    const buf = Buffer.alloc(WIN_S * RATE * 2);
    const n = fs.readSync(fd, buf, 0, buf.length, base + startS * RATE * 2);
    const pcm = buf.subarray(0, n);
    const h = Buffer.alloc(44);
    h.write("RIFF", 0); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16);
    h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(RATE, 24); h.writeUInt32LE(RATE * 2, 28);
    h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(pcm.length, 40);
    fs.writeFileSync(dest, Buffer.concat([h, pcm]));
  } finally { fs.closeSync(fd); }
}

/** Top windows by reaction score, 60 s centred on the peak, non-overlapping. */
function pickWindows(events, count, secs) {
  const ranked = [...events].sort((a, b) => eventScore(b) - eventScore(a));
  const out = [];
  for (const e of ranked) {
    if (out.length >= count) break;
    const startS = Math.max(0, Math.min(secs - WIN_S, e.peakS - WIN_S / 2));
    if (!out.some((o) => startS < o.startS + WIN_S && o.startS < startS + WIN_S)) out.push({ startS, endS: startS + WIN_S });
  }
  return out.sort((a, b) => a.startS - b.startS);
}

if (require.main === module) {
  const count = Number(process.argv[2] || 20), budgetMs = Number(process.argv[3] || 10) * 60000;
  const { events, stats } = loadReactions();
  const wins = pickWindows(events, count, stats.seconds);
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "spike-nvad-"));
  const t0 = Date.now();
  const results = [];
  for (const w of wins) {
    if (Date.now() - t0 > budgetMs) { console.log("budget exhausted, stopping"); break; }
    const wav = path.join(scratch, `w${w.startS}.wav`);
    cutWav(path.join(WORK, "audio-16k.wav"), w.startS, wav);
    const r = spawnSync(python, ["-I", worker, "--audio", wav, "--model", "base", "--language", "pt", "--no-vad", "--window-seconds", "60"], { shell: false, windowsHide: true, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    const words = [];
    for (const line of String(r.stdout || "").split("\n")) {
      let o; try { o = JSON.parse(line); } catch { continue; }
      if (o.type === "segment") for (const x of o.words) words.push({ text: x.text.trim(), startMs: Math.round((w.startS + x.start) * 1000), endMs: Math.round((w.startS + x.end) * 1000) });
      if (o.type === "error") console.log(`  error: ${o.message}`);
    }
    results.push({ ...w, words, text: words.map((x) => x.text).join(" ") });
    console.log(`${fmt(w.startS * 1000)}: ${words.length} words (${((Date.now() - t0) / 1000).toFixed(0)} s total)`);
  }
  fs.rmSync(scratch, { recursive: true, force: true });
  writeOut2("nvad.json", { model: "base", vad: false, windows: results.length, wallMs: Date.now() - t0, results });
  console.log(`done ${results.length} windows in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}

module.exports = { eventScore };
