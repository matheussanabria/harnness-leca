// @ts-check
"use strict";
/**
 * Renders the caption layer of a video (EP-27.06, ADR-021): one transparent PNG per visual state, never per frame,
 * plus `estados.json` with the frame range of each image. The page is served by a throw-away server on 127.0.0.1 and
 * opened with the motion capture service, so it may only load that origin and the allowed font and icon CDNs.
 */
const fs = require("fs");
const http = require("http");
const path = require("path");
const { openScreen } = require("./motion-export-capture.service");
const { paginate, buildStates, toFrames } = require("./video-captions-layout.service");
const { validateCaptions } = require("./video-schema-captions");
const { FONTS, STYLE_DEFAULTS } = require("./video-captions-style");
const { FPS } = require("./video-schema.service");

const PAGE_DIR = path.join(__dirname, "..", "..", "public", "video-captions");
const ASSETS = { "/": ["index.html", "text/html"], "/captions.js": ["captions.js", "text/javascript"], "/captions.css": ["captions.css", "text/css"] };
const MAX_IMAGES = 3000;
const OWN_OUTPUT = /^(\d{5}\.png|estados\.json)$/;

class CaptionsRenderError extends Error {
  /** @param {string} code @param {string} message */
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

/** @param {string} json @returns {Promise<{ url: string, close: () => void }>} */
function servePage(json) {
  const server = http.createServer((req, res) => {
    const route = String(req.url || "").split("?")[0];
    const asset = Object.hasOwn(ASSETS, route) ? ASSETS[/** @type {keyof typeof ASSETS} */ (route)] : null;
    if (route !== "/data.json" && !asset) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "Content-Type": `${asset ? asset[1] : "application/json"}; charset=utf-8`, "Cache-Control": "no-store" });
    return res.end(asset ? fs.readFileSync(path.join(PAGE_DIR, asset[0])) : json);
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = /** @type {import("net").AddressInfo} */ (server.address());
      resolve({ url: `http://127.0.0.1:${address.port}/`, close: () => { server.closeAllConnections(); server.close(); } });
    });
  });
}

/** Validates the request and turns captions into the timeline of images. Pure. @param {any} spec */
function planRender(spec) {
  const { captions, durationMs } = spec;
  const fps = spec.fps ?? 30;
  const size = spec.size ?? { w: 1080, h: 1920 };
  const check = validateCaptions(captions, { durationMs });
  if (!check.ok) throw new CaptionsRenderError("invalid_captions", `captions@1 invalido: ${check.errors[0].code} em ${check.errors[0].path}`);
  if (!captions.style) throw new CaptionsRenderError("style_required", "Escolha um estilo de legenda: yellow, box ou band.");
  if (!Number.isInteger(durationMs) || durationMs <= 0) throw new CaptionsRenderError("invalid_duration", "durationMs precisa ser um inteiro maior que zero.");
  if (!FPS.has(fps)) throw new CaptionsRenderError("invalid_fps", "fps precisa ser 24, 30 ou 60.");
  if (!(Number.isInteger(size.w) && size.w % 2 === 0 && size.w >= 270 && size.w <= 2160 && size.w * 16 === size.h * 9)) {
    throw new CaptionsRenderError("unsupported_size", "A legenda so e desenhada para video vertical 9:16, por exemplo 1080x1920.");
  }
  const pages = paginate(captions);
  const frames = toFrames(buildStates(captions, pages, { durationMs }), fps);
  const images = frames.filter((f) => f.page !== null).length;
  const limit = spec.maxImages ?? MAX_IMAGES;
  if (images > limit) throw new CaptionsRenderError("too_many_images", `Seriam ${images} imagens; o limite e ${limit}.`);
  const style = { ...STYLE_DEFAULTS, ...captions.style };
  const data = {
    words: captions.words.map((/** @type {{ text: string }} */ w) => w.text),
    pages: pages.map((p) => p.lines), position: captions.layout?.position ?? "bottom", style, durationMs,
    font: { name: style.font, ...FONTS[/** @type {keyof typeof FONTS} */ (style.font)] },
    items: frames.map((f) => ({ atMs: (f.startFrame * 1000) / fps, page: f.page, active: f.active })),
  };
  return { fps, size, style, frames, data, totalFrames: Math.round((durationMs * fps) / 1000) };
}

/**
 * @param {{
 *   captions: any, durationMs: number, outDir: string, fps?: number, size?: { w: number, h: number }, maxImages?: number,
 *   signal?: AbortSignal, onProgress?: (done: number, total: number) => void,
 *   launch?: () => Promise<{ browser: import("playwright-core").Browser }>
 * }} spec
 */
async function renderCaptions(spec) {
  const plan = planRender(spec);
  const check = () => { if (spec.signal?.aborted) throw new CaptionsRenderError("cancelled", "Render de legendas cancelado."); };
  check();
  fs.mkdirSync(spec.outDir, { recursive: true });
  // Only files this renderer wrote before are replaced; anything else in the folder stays.
  for (const name of fs.readdirSync(spec.outDir)) if (OWN_OUTPUT.test(name)) fs.unlinkSync(path.join(spec.outDir, name));
  const launch = spec.launch || require("../../../tools/atelier-pilot/lib/browser").launchBrowser;
  const server = await servePage(JSON.stringify(plan.data));
  /** @type {any} */ let browser = null;
  try {
    ({ browser } = await launch());
    let screen;
    try {
      screen = await openScreen(browser, { url: server.url, width: 1080, height: 1920, scale: plan.size.w / 1080 });
    } catch (err) {
      const font = /font_unavailable: ([^\n]+)/.exec(String(/** @type {Error} */ (err).message));
      if (font) throw new CaptionsRenderError("font_unavailable", `A fonte "${font[1].trim()}" nao carregou. As fontes do Google precisam de rede; "Segoe UI" e local no Windows.`);
      throw err;
    }
    /** @type {{ image: string | null, startFrame: number, endFrame: number }[]} */ const items = [];
    let images = 0;
    for (let i = 0; i < plan.frames.length; i += 1) {
      check();
      const frame = plan.frames[i];
      let image = null;
      if (frame.page !== null) {
        image = `${String(images).padStart(5, "0")}.png`;
        fs.writeFileSync(path.join(spec.outDir, image), await screen.shot(plan.data.items[i].atMs, { transparent: true }));
        images += 1;
      }
      items.push({ image, startFrame: frame.startFrame, endFrame: frame.endFrame });
      spec.onProgress?.(i + 1, plan.frames.length);
    }
    const file = path.join(spec.outDir, "estados.json");
    const doc = { schema: "caption-states@1", fps: plan.fps, size: plan.size, style: plan.style, totalFrames: plan.totalFrames, items };
    fs.writeFileSync(`${file}.tmp`, `${JSON.stringify(doc, null, 2)}\n`);
    fs.renameSync(`${file}.tmp`, file);
    return { file, images, states: items.length };
  } finally {
    if (browser) await browser.close().catch(() => undefined);
    server.close();
  }
}

module.exports = { renderCaptions, planRender, CaptionsRenderError, MAX_IMAGES };
