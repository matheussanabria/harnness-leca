// @ts-check
// EP-30.03 CP-14: worst-case text stays inside the safe area in a real browser (skipped without Chrome or Edge).
const test = require("node:test");
const assert = require("node:assert/strict");
const { renderBlock } = require("../ui/server/services/video-blocks");
const { getProfile, fontsCssUrl } = require("../ui/server/services/video-style-profiles.service");

const profile = getProfile("editorial");
const SIZE = { w: 1080, h: 1920 };
const long = "Analisa o meu nicho e escreve os roteiros de sete videos da semana pra eu revisar";

/** Longest allowed text of each block. */
const WORST = [
  { type: "kinetic-caption", props: { text: "Todo mundo posta todo dia e quase ninguem mede o que realmente funciona de verdade ali" } },
  { type: "kinetic-caption", props: { text: "internacionalizacao desconstitucionalizacao anticonstitucionalissimamente", slot: "center" } },
  { type: "step-number", props: { number: "888", label: "ABCDEFGHIJKL" } },
  { type: "chip", props: { label: "ABCDEFGHIJKLMNOP", title: "Um titulo bem longo para testar quebra de linha do cartao", command: "npx skills add heygen-com/hyperframes --global --yes --verbose" } },
  { type: "prompt-typewriter", props: { text: long, tags: ["aaaaaaaaaaaaaaaaaaaaaaaa", "bbbbbbbbbbbbbbbbbbbbbbbb", "cccccccccccccccccccccccc", "dddddddddddddddddddddddd"] } },
  { type: "cta-comment", props: { lead: "ABCDEFGHIJKLMNOPQRSTUVWX", keyword: "ABCDEFGHIJKLMNOPQRSTUVWX", reward: "prompt com passo a passo completo gratis" } },
];

let launchBrowser = null;
try { ({ launchBrowser } = require("../tools/atelier-pilot/lib/browser")); } catch { /* no launcher: skip */ }

test("CP-14: the longest text of each block stays inside the safe area (real browser)", async (t) => {
  if (!launchBrowser) return t.skip("browser launcher not available");
  /** @type {any} */ let session;
  try { session = await launchBrowser(); } catch (e) { return t.skip(`no browser: ${String(/** @type {Error} */ (e).message).split("\n")[0]}`); }
  try {
    const page = await session.browser.newPage({ viewport: { width: SIZE.w, height: SIZE.h } });
    const safe = { x0: SIZE.w * profile.safeArea.left, x1: SIZE.w * (1 - profile.safeArea.right), y0: SIZE.h * profile.safeArea.top, y1: SIZE.h * (1 - profile.safeArea.bottom) };
    for (const [i, block] of WORST.entries()) {
      const bg = profile.backgrounds["bg-b"];
      const out = renderBlock(block, { profile, background: "bg-b", t0: 0, dur: 6000, prefix: `s1b${i}`, size: SIZE });
      const html = `<!doctype html><link rel="stylesheet" href="${fontsCssUrl(profile)}"><body style="margin:0"><div style="position:relative;width:${SIZE.w}px;height:${SIZE.h}px;background:${bg.color}">${out.html}</div></body>`;
      await page.setContent(html, { waitUntil: "load" });
      await page.evaluate(() => Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 5000))]));
      const result = await page.evaluate(() => {
        const items = [...document.querySelectorAll("[data-pid]")].slice(1); // skip the slot wrapper
        return items.map((el) => {
          const r = el.getBoundingClientRect();
          return { pid: el.getAttribute("data-pid"), x0: r.left, x1: r.right, y0: r.top, y1: r.bottom, overflowX: el.scrollWidth - el.clientWidth };
        });
      });
      for (const r of result) {
        const label = `${block.type} ${r.pid}`;
        assert.ok(r.x0 >= safe.x0 - 1 && r.x1 <= safe.x1 + 1, `${label} horizontal: ${Math.round(r.x0)}..${Math.round(r.x1)} outside ${Math.round(safe.x0)}..${Math.round(safe.x1)}`);
        assert.ok(r.y0 >= safe.y0 - 1 && r.y1 <= safe.y1 + 1, `${label} vertical: ${Math.round(r.y0)}..${Math.round(r.y1)} outside ${Math.round(safe.y0)}..${Math.round(safe.y1)}`);
        assert.ok(r.overflowX <= 1, `${label} overflows its box by ${r.overflowX}px`);
      }
    }
  } finally {
    await session.browser.close();
  }
});
