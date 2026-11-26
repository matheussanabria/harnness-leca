"use strict";
// EP-27.00 spike B: caption layer with a transparent background (page.screenshot omitBackground) at 1080x1920,
// ms per frame and PNG weight, alpha check inside Chrome, then ffmpeg overlay over a 60 s video.
// Usage: node alpha.js <bruto.mp4> <outDir> [ffmpegPath]. Throwaway measurement script, not product code.
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const { launchBrowser } = require("../atelier-pilot/lib/browser");

const [video, outDir, ffmpeg = "ffmpeg"] = process.argv.slice(2);
const WORDS = "Primeiro o sistema transcreve a fala e descobre o tempo de cada palavra".split(" ");
const W = 1080, H = 1920;

const html = (active) => `<!doctype html><meta charset="utf-8"><style>
html,body{margin:0;background:transparent}
.cap{position:absolute;left:90px;right:90px;top:1350px;font:800 72px/1.25 "Segoe UI",sans-serif;text-align:center;color:#fff;
text-shadow:0 4px 12px rgba(0,0,0,.85)}.cap b{color:#ffd400}</style>
<div class="cap">${WORDS.map((w, i) => (i === active ? `<b>${w}</b>` : w)).join(" ")}</div>`;

function run(args) {
  return new Promise((resolve, reject) => {
    const t0 = Date.now();
    const p = spawn(ffmpeg, args, { stdio: ["ignore", "ignore", "pipe"], windowsHide: true });
    let err = "";
    p.stderr.on("data", (d) => { err += d; });
    p.on("close", (code) => (code === 0 ? resolve(Date.now() - t0) : reject(new Error(err.slice(-400)))));
  });
}

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const { browser } = await launchBrowser();
  const page = await (await browser.newContext({ viewport: { width: W, height: H } })).newPage();
  const files = [];
  const t0 = Date.now();
  for (let i = 0; i < WORDS.length; i += 1) {
    await page.setContent(html(i), { waitUntil: "load" });
    const file = path.join(outDir, `cap${String(i).padStart(2, "0")}.png`);
    fs.writeFileSync(file, await page.screenshot({ type: "png", omitBackground: true }));
    files.push(file);
  }
  const perState = (Date.now() - t0) / WORDS.length;
  // per-frame mode: same page, 60 screenshots, as the motion export does
  const f0 = Date.now();
  for (let i = 0; i < 60; i += 1) await page.screenshot({ type: "png", omitBackground: true });
  const perFrame = (Date.now() - f0) / 60;
  const bytes = files.map((f) => fs.statSync(f).size);
  const b64 = fs.readFileSync(files[3]).toString("base64");
  const alpha = await page.evaluate(async (data) => {
    const bmp = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const c = new OffscreenCanvas(bmp.width, bmp.height).getContext("2d");
    c.drawImage(bmp, 0, 0);
    const px = (x, y) => c.getImageData(x, y, 1, 1).data[3];
    return { cornerAlpha: px(2, 2), textAlpha: Math.max(...Array.from({ length: 40 }, (_, k) => px(300 + k * 12, 1400))) };
  }, b64);
  await browser.close();

  // overlay each state for 1/12 of the first 60 s
  const step = 5;
  const inputs = files.flatMap((f) => ["-i", f]);
  let chain = "[0:v]"; const parts = [];
  files.forEach((_, i) => {
    parts.push(`${chain}[${i + 1}:v]overlay=enable='between(t,${i * step},${(i + 1) * step})'[v${i}]`);
    chain = `[v${i}]`;
  });
  const out = path.join(outDir, "com-legenda.mp4");
  const ms = await run(["-y", "-loglevel", "error", "-i", video, ...inputs, "-filter_complex", parts.join(";"), "-map", chain, "-map", "0:a", "-c:v", "libx264", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-c:a", "copy", out]);
  console.log(JSON.stringify({ states: WORDS.length, msPerStateRender: Math.round(perState), msPerFrameRender: Math.round(perFrame), pngBytes: { min: Math.min(...bytes), max: Math.max(...bytes) }, alpha, overlayMs: ms, overlayOut: out }));
})().catch((e) => { console.error(e); process.exit(1); });
