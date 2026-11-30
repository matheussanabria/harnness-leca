// @ts-check
"use strict";
/**
 * EP-28.10 round 3, step 1: scene changes and visual activity, local. One ffmpeg pass over a downscaled 5 fps stream
 * (scale=320:-2, fps=5, select with scene score) prints the score of every frame through the metadata filter.
 * A scene change is a score above 0.35; the visual activity of a second is the mean score of its frames.
 * CPU heavy (decodes the whole video): do not run it while another long job is using the machine.
 */
const { spawn } = require("child_process");
const { VIDEO, ffmpegPath, writeOut3, OUT3 } = require("./sugestao-r3-common");

const THRESHOLD = 0.35;

function run() {
  const args = ["-hide_banner", "-nostats", "-i", VIDEO, "-an", "-sn", "-vf", "scale=320:-2,fps=5,select='gte(scene,0)',metadata=print:key=lavfi.scene_score", "-f", "null", "-"];
  return new Promise((resolve, reject) => {
    const child = spawn(ffmpegPath(), args, { shell: false, windowsHide: true, stdio: ["ignore", "ignore", "pipe"] });
    /** @type {{ t: number, score: number }[]} */
    const frames = [];
    let pts = 0, rest = "";
    const onLine = (/** @type {string} */ line) => {
      const p = /pts_time:([\d.]+)/.exec(line);
      if (p) { pts = Number(p[1]); return; }
      const s = /lavfi\.scene_score=([\d.]+)/.exec(line);
      if (s) frames.push({ t: pts, score: Number(s[1]) });
    };
    child.stderr.on("data", (d) => { const parts = (rest + d).split(/\r?\n/); rest = parts.pop() || ""; parts.forEach(onLine); });
    child.on("error", reject);
    child.on("close", (code) => { onLine(rest); code === 0 ? resolve(frames) : reject(new Error(`ffmpeg exit ${code}`)); });
  });
}

(async () => {
  const t0 = Date.now();
  const frames = /** @type {{ t: number, score: number }[]} */ (await run());
  const secs = Math.ceil((frames.length ? frames[frames.length - 1].t : 0) + 1);
  const sum = new Array(secs).fill(0), cnt = new Array(secs).fill(0);
  const changes = [];
  for (const f of frames) {
    const i = Math.min(secs - 1, Math.floor(f.t));
    sum[i] += f.score; cnt[i]++;
    if (f.score > THRESHOLD) changes.push(+f.t.toFixed(2));
  }
  const activity = sum.map((v, i) => +(cnt[i] ? v / cnt[i] : 0).toFixed(4));
  const stats = { frames: frames.length, seconds: secs, sceneChanges: changes.length, threshold: THRESHOLD, wallMs: Date.now() - t0 };
  writeOut3("cenas.json", { stats, changes, activity });
  console.log(JSON.stringify(stats), `out: ${OUT3}`);
})().catch((e) => { console.error(e.message); process.exit(1); });
