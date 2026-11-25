// EP-26.12: more brand kits per business profile. Server contract for marca.variacoes, the brand options with their
// contrast rules, and the flow in a real browser (create a brand, apply it, find it saved in the profile file).
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { validateProfile } = require("../ui/server/services/business-profile/profile-schema");

const load = (file) => import(pathToFileURL(path.join(__dirname, "../ui/web/src/features/carousel", file)).href);
const variation = (over = {}) => ({ nome: "Noite", cores: { principal: "#FF7A1A", apoio: "#2a1442" }, fontes: { titulo: "Oswald", texto: "Inter" }, ...over });

test("CP-01: the profile accepts up to eight brand variations and refuses a bad one with its path", () => {
  const ok = validateProfile({ versao: 1, marca: { cores: { principal: "#ff5a1f", apoio: "#3e4152" }, variacoes: [variation()] } });
  assert.equal(ok.ok, true);
  assert.equal(ok.profile.marca.variacoes[0].cores.principal, "#ff7a1a");
  const bad = validateProfile({ versao: 1, marca: { variacoes: [variation({ cores: { principal: "laranja" } })] } });
  assert.deepEqual([bad.ok, bad.field], [false, "marca.variacoes[0].cores.principal"]);
  const extra = validateProfile({ versao: 1, marca: { variacoes: [variation({ logo: "x" })] } });
  assert.equal(extra.field, "marca.variacoes[0].logo");
  const many = validateProfile({ versao: 1, marca: { variacoes: Array.from({ length: 9 }, () => variation()) } });
  assert.deepEqual([many.ok, many.field], [false, "marca.variacoes"]);
});

test("CP-02: brand options list the main brand first and every option keeps text at 4.5:1", async () => {
  const { brandOptions, brandFromOption, contrast } = await load("brand.ts");
  const profile = {
    versao: 1,
    marca: { cores: { principal: "#ffe600", apoio: "#fafafa" }, variacoes: [variation(), variation({ nome: " ", cores: { principal: "#000000", apoio: "#000000" } })] },
  };
  const options = brandOptions(profile);
  assert.deepEqual(
    options.map((o) => [o.id, o.nome]),
    [
      ["principal", "Marca principal"],
      ["v0", "Noite"],
      ["v1", "Marca 3"],
    ],
  );
  for (const o of options) {
    const { paleta } = brandFromOption(o);
    for (const tone of ["claro", "escuro"]) assert.ok(contrast(paleta[tone].fg, paleta[tone].bg) >= 4.5, `${o.nome} ${tone}`);
  }
  assert.equal(brandFromOption(options[1]).paleta.ft, "Oswald");
  assert.deepEqual(brandOptions(null).length, 1, "no profile: only the main entry, with the defaults");
});

const ROOT = path.join(__dirname, "..");
const BUILT = fs.existsSync(path.join(ROOT, "ui/public/dist/islands")) && fs.readdirSync(path.join(ROOT, "ui/public/dist/islands")).some((f) => f.startsWith("canvas-carousel-"));

test("CP-03: in a real browser a new brand is saved in the profile and applied to the carousel", { timeout: 240000 }, async (t) => {
  if (!BUILT) return t.skip("island not built (npm run build:web)");
  let browser;
  try {
    browser = (await require("../tools/atelier-pilot/lib/browser").launchBrowser()).browser;
  } catch {
    return t.skip("no browser available");
  }
  const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "harness-brands-e2e-"));
  process.env.HARNESS_DB_PATH = path.join(TMP, "h.sqlite");
  process.env.HARNESS_PROJECTS_DIR = path.join(TMP, "projects");
  fs.mkdirSync(path.join(TMP, "projects", "e2e-marcas"), { recursive: true });
  const server = require("../ui/server").createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const saved = await fetch(`${base}/api/business-profile?project=e2e-marcas`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: base },
      body: JSON.stringify({ profile: { versao: 1, marca: { cores: { principal: "#ff5a1f", apoio: "#3e4152" } } }, baseRev: null }),
    });
    assert.equal(saved.status, 200);
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`${base}/carrosseis?p=e2e-marcas`);
    await page.waitForSelector('[data-view="canvas-carousel"]', { timeout: 60000 });
    await page.click("[data-canvas-create]");
    await page.waitForSelector(".carousel-editor", { timeout: 60000 });
    await page.click('.dock-tab:has-text("Carrossel")');
    await page.click('.dock-sec__head:has-text("Marca e perfil")');
    const brands = page.locator('fieldset:has(legend:has-text("Marcas do perfil"))');
    await brands.locator('label:has-text("Nome") input').fill("Noite");
    await brands.locator('label:has-text("Cor de apoio") input').fill("#2a1442");
    await brands.locator('button:has-text("Salvar marca")').click();
    await page.waitForFunction(() => /Noite/.test(document.querySelector(".carousel-brands")?.textContent || ""), null, { timeout: 60000 });
    await brands.locator('li:has-text("Noite") button:has-text("Aplicar")').click();
    await page.waitForFunction(() => document.querySelector('[data-slide-index="1"] .slide')?.classList.contains("tpl-marca"), null, { timeout: 60000 });
    const dark = await page.evaluate(() => getComputedStyle(document.querySelector('[data-slide-index="1"] .slide')).backgroundColor);
    assert.notEqual(dark, "rgb(62, 65, 82)", "the dark slides take the new brand, not the main one");
    const file = JSON.parse(fs.readFileSync(path.join(TMP, "projects", "e2e-marcas", "context", "perfil-negocio.json"), "utf8"));
    assert.deepEqual(file.marca.variacoes.map((v) => v.nome), ["Noite"]);
    assert.deepEqual(errors, []);
    await page.close();
  } finally {
    await browser.close();
    server.close();
    try {
      fs.rmSync(TMP, { recursive: true, force: true });
    } catch {
      /* Windows may hold a handle */
    }
  }
});
