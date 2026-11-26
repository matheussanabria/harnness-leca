"use strict";
// EP-27.00 spike A (mediabunny path): in headless Chrome, decode a recorded video, keep 3 segments, re-encode to MP4
// and extract 16 kHz mono WAV. Reports time and JS heap. Throwaway measurement script, not product code.
// Usage: node mediabunny-cut.js <bruto.mp4> <outDir>
const fs = require("fs");
const path = require("path");
const { launchBrowser } = require("../atelier-pilot/lib/browser");
const http = require("http");
const { findModuleFile } = require("../../ui/server/services/motion-export-encode.service");

const [video, outDir] = process.argv.slice(2);
const ORIGIN = "http://localhost:9";
const SEGMENTS = process.env.SEGS ? JSON.parse(process.env.SEGS) : [[0, 10], [20, 30], [40, 50]];

const PAGE = async (segments) => {
  const mb = await import("/__s/mb.mjs");
  const out = { heapPeakMb: 0 };
  const heap = () => { const m = performance.memory; if (m) out.heapPeakMb = Math.max(out.heapPeakMb, Math.round(m.usedJSHeapSize / 1048576)); };
  const url = window.__videoUrl;
  const blob = url ? null : await (await fetch("/__s/video.mp4")).blob();
  const open = () => new mb.Input({ source: url ? new mb.UrlSource(url) : new mb.BlobSource(blob), formats: mb.ALL_FORMATS });
  const probeIn = open();
  const vt = await probeIn.getPrimaryVideoTrack();
  const at = await probeIn.getPrimaryAudioTrack();
  out.video = { codec: vt.codec, w: vt.displayWidth, h: vt.displayHeight, duration: await vt.computeDuration() };
  out.audio = { codec: at.codec, rate: at.sampleRate, ch: at.numberOfChannels };
  out.canEncode = { avc: await mb.canEncodeVideo("avc", { width: 1080, height: 1920, bitrate: mb.QUALITY_HIGH }), aac: await mb.canEncodeAudio("aac") };

  // 1) segments -> one MP4 (decode, shift timestamps, encode)
  let t0 = performance.now();
  const target = new mb.BufferTarget();
  const output = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: "in-memory" }), target });
  const vsrc = new mb.VideoSampleSource({ codec: "avc", bitrate: mb.QUALITY_HIGH });
  const asrc = new mb.AudioSampleSource({ codec: "aac", bitrate: 128000 });
  output.addVideoTrack(vsrc, { frameRate: 30 });
  output.addAudioTrack(asrc);
  await output.start();
  const vsink = new mb.VideoSampleSink(vt);
  const asink = new mb.AudioSampleSink(at);
  let offset = 0, frames = 0;
  for (const [a, b] of segments) {
    for await (const s of vsink.samples(a, b)) { s.setTimestamp(offset + s.timestamp - a); await vsrc.add(s); s.close(); frames += 1; if (frames % 60 === 0) heap(); }
    for await (const s of asink.samples(a, b)) { s.setTimestamp(offset + s.timestamp - a); await asrc.add(s); s.close(); }
    offset += b - a;
  }
  await output.finalize();
  out.cut = { ms: Math.round(performance.now() - t0), frames, outSeconds: offset, bytes: target.buffer.byteLength };
  out.cutBase64 = null;
  window.__cut = new Uint8Array(target.buffer);

  // 2) 16 kHz mono WAV
  t0 = performance.now();
  const wavTarget = new mb.BufferTarget();
  const conv = await mb.Conversion.init({ input: open(), output: new mb.Output({ format: new mb.WavOutputFormat(), target: wavTarget }), video: { discard: true }, audio: { numberOfChannels: 1, sampleRate: 16000 } });
  await conv.execute();
  heap();
  out.wav = { ms: Math.round(performance.now() - t0), bytes: wavTarget.buffer.byteLength };
  window.__wav = new Uint8Array(wavTarget.buffer);
  return out;
};

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const mbFile = findModuleFile(["mediabunny", "dist", "bundles", "mediabunny.min.mjs"]);
  const { browser } = await launchBrowser();
  const page = await browser.newPage();
  await page.route("**/*", (route) => {
    const u = new URL(route.request().url());
    if (u.origin !== ORIGIN) return route.abort();
    if (u.pathname === "/") return route.fulfill({ contentType: "text/html", body: "<!doctype html><meta charset=utf-8>" });
    if (u.pathname === "/__s/mb.mjs") return route.fulfill({ contentType: "text/javascript", body: fs.readFileSync(mbFile) });
    if (u.pathname === "/__s/video.mp4") return route.fulfill({ contentType: "video/mp4", body: fs.readFileSync(video) });
    return route.abort();
  });
  let server = null;
  let startUrl = `${ORIGIN}/`;
  if (process.env.RANGE === "1") {
    // same-origin real server (127.0.0.1 is a secure context): page, mediabunny and the video with Range support
    const size = fs.statSync(video).size;
    server = http.createServer((req, res) => {
      const p = new URL(req.url, "http://x").pathname;
      if (p === "/") { res.writeHead(200, { "Content-Type": "text/html" }); return res.end("<!doctype html><meta charset=utf-8>"); }
      if (p === "/__s/mb.mjs") { res.writeHead(200, { "Content-Type": "text/javascript" }); return res.end(fs.readFileSync(mbFile)); }
      const m = /bytes=(\d+)-(\d*)/.exec(req.headers.range || "");
      const start = m ? Number(m[1]) : 0;
      const end = m && m[2] ? Number(m[2]) : size - 1;
      res.writeHead(m ? 206 : 200, { "Accept-Ranges": "bytes", "Content-Type": "video/mp4", "Content-Length": end - start + 1, ...(m ? { "Content-Range": `bytes ${start}-${end}/${size}` } : {}) });
      fs.createReadStream(video, { start, end }).pipe(res);
    }).listen(0, "127.0.0.1");
    await new Promise((r) => server.once("listening", r));
    const base = `http://127.0.0.1:${server.address().port}`;
    await page.unroute("**/*");
    await page.addInitScript((u) => { window.__videoUrl = u; }, `${base}/v.mp4`);
    startUrl = `${base}/`;
  }
  await page.goto(startUrl);
  const t0 = Date.now();
  const result = await page.evaluate(`(${PAGE.toString()})(${JSON.stringify(SEGMENTS)})`);
  const total = Date.now() - t0;
  for (const [key, file] of [["__cut", "mediabunny-cortado.mp4"], ["__wav", "mediabunny-16k.wav"]]) {
    const b64 = await page.evaluate((k) => { let s = ""; const u = window[k]; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); }, key);
    fs.writeFileSync(path.join(outDir, file), Buffer.from(b64, "base64"));
  }
  await browser.close();
  if (server) server.close();
  console.log(JSON.stringify({ ...result, totalMs: total }));
})().catch((e) => { console.error(e); process.exit(1); });
