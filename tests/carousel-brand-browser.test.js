// EP-26.02 CP-08: business profile in the real carousel editor. Creates a profile through the API, applies the brand
// from the side panel and checks the painted slide colours and fonts. Skipped without Chrome or the island build.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const DIST = path.join(ROOT, "ui/public/dist/islands");
const BUILT = fs.existsSync(DIST) && fs.readdirSync(DIST).some((f) => f.startsWith("canvas-carousel-"));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "harness-brand-e2e-"));
const SLUG = "e2e-marca";
process.env.HARNESS_DB_PATH = path.join(TMP, "h.sqlite");
process.env.HARNESS_PROJECTS_DIR = path.join(TMP, "projects");
fs.mkdirSync(path.join(TMP, "projects", SLUG), { recursive: true });

let server;
let browser;
let base;

test.before(async () => {
  if (!BUILT) return;
  try {
    const { launchBrowser } = require("../tools/atelier-pilot/lib/browser");
    browser = (await launchBrowser()).browser;
  } catch {
    return;
  }
  const { createServer } = require("../ui/server");
  server = createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  try {
    await browser?.close();
  } catch {
    /* already gone */
  }
  server?.close();
  try {
    fs.rmSync(TMP, { recursive: true, force: true });
  } catch {
    /* Windows may hold a handle */
  }
});

const skip = () => (!BUILT ? "island not built (npm run build:web)" : !browser ? "no browser available" : false);

test("CP-08: the saved profile brands the carousel in a real browser", { timeout: 180000 }, async (t) => {
  if (skip()) return t.skip(skip());
  const profile = {
    versao: 1,
    negocio: { nome: "Loja Teste" },
    marca: { cores: { principal: "#ffe600", apoio: "#fafafa" }, fontes: { titulo: "Oswald", texto: "Space Grotesk" } },
  };
  const saved = await fetch(`${base}/api/business-profile?project=${SLUG}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: base },
    body: JSON.stringify({ profile, baseRev: null }),
  });
  assert.equal(saved.status, 200);

  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${base}/carrosseis?p=${SLUG}`);
  await page.waitForSelector('[data-view="canvas-carousel"]', { timeout: 60000 });
  await page.click("[data-canvas-create]");
  await page.waitForSelector(".carousel-editor", { timeout: 60000 });
  await page.click('.dock-tab:has-text("Carrossel")');
    await page.click('.dock-sec__head:has-text("Marca e perfil")');
  await page.waitForSelector('legend:has-text("Perfil do negócio")', { timeout: 60000 });
  assert.equal(await page.inputValue('label:has-text("Nome do negócio") input'), "Loja Teste");
  await page.click('button:has-text("Aplicar marca")');
  await page.waitForFunction(() => document.querySelector('[data-slide-index="0"] .slide')?.classList.contains("tpl-marca"), null, {
    timeout: 60000,
  });

  const painted = await page.evaluate(() => {
    const slide = document.querySelector('[data-slide-index="0"] .slide');
    const title = slide.querySelector(".s-titulo");
    return {
      bg: getComputedStyle(slide).backgroundColor,
      fg: getComputedStyle(title).color,
      font: getComputedStyle(title).fontFamily,
    };
  });
  const rgb = (s) => s.match(/\d+/g).slice(0, 3).map(Number);
  const lum = (c) => {
    const [r, g, b] = c.map((v) => {
      const x = v / 255;
      return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [a, b] = [lum(rgb(painted.bg)), lum(rgb(painted.fg))].sort((m, n) => n - m);
  assert.ok((a + 0.05) / (b + 0.05) >= 4.5, `contrast of ${painted.fg} on ${painted.bg}`);
  assert.match(painted.font, /Oswald/);
  assert.deepEqual(errors, []);
  await page.close();
});
