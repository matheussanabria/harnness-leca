#!/usr/bin/env node
// @ts-check
// E2E of move and copy in the Canvas catalog (EP-25.13): own UI server on a spare port with a temp projects dir and
// database, headless Edge. Creates a mind map without a project, moves it to a project, undoes, copies, and checks
// disk and registry after each step. Screenshots go to SHOTS_DIR.
//   npm run e2e:ownership   (needs Microsoft Edge; builds the islands when needed)
const { spawn, spawnSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { DatabaseSync } = require("node:sqlite");

const ROOT = path.resolve(__dirname, "..");
const PORT = Number(process.env.E2E_PORT) || 4395;
const BASE = `http://127.0.0.1:${PORT}`;
const SHOTS = process.env.SHOTS_DIR || path.join(os.tmpdir(), "ownership-shots");

/** @param {boolean} ok @param {string} label */
function check(ok, label) {
  console.log(`${ok ? "ok  " : "FAIL"} ${label}`);
  if (!ok) process.exitCode = 1;
}

async function main() {
  if (!fs.existsSync(path.join(ROOT, "ui/public/dist/islands.js")) && spawnSync("npm", ["run", "build:web"], { cwd: ROOT, stdio: "inherit", shell: true }).status !== 0) {
    throw new Error("npm run build:web failed");
  }
  fs.mkdirSync(SHOTS, { recursive: true });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ownership-e2e-"));
  const projects = path.join(tmp, "projects");
  for (const slug of ["alfa", "beta"]) fs.mkdirSync(path.join(projects, slug), { recursive: true });
  fs.writeFileSync(path.join(projects, ".active"), "alfa\n");
  const dbPath = path.join(tmp, "h.sqlite");
  const env = { ...process.env, PORT: String(PORT), HARNESS_PROJECTS_DIR: projects, HARNESS_DB_PATH: dbPath, HARNESS_ENGINE_HOST: "0" };
  const server = spawn(process.execPath, ["ui/server.js"], { cwd: ROOT, env, stdio: "ignore" });
  /** @type {import("playwright-core").Browser | null} */
  let browser = null;
  const boards = (/** @type {string} */ owner) => {
    const dir = path.join(projects, owner, "canvas");
    return fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /^[0-9a-f-]{36}\.json$/.test(f)) : [];
  };
  const registry = () => {
    const db = new DatabaseSync(dbPath);
    try { return /** @type {any[]} */ (db.prepare("SELECT owner_slug AS owner, derived_from AS derivedFrom FROM artifacts ORDER BY created_at").all()); } finally { db.close(); }
  };
  try {
    const until = Date.now() + 20000;
    while (Date.now() < until) { try { if ((await fetch(`${BASE}/`)).ok) break; } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 250)); }
    const { chromium } = require("playwright-core");
    browser = await chromium.launch({ channel: "msedge", headless: true });
    const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
    const errors = /** @type {string[]} */ ([]);
    const failed = /** @type {string[]} */ ([]);
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("response", (r) => { if (r.status() >= 400 && !r.url().includes("/api/artifacts/") ) failed.push(`${r.status()} ${r.url().replace(BASE, "")}`); });

    await page.goto(`${BASE}/mapa-mental?p=_pessoal`);
    await page.waitForSelector("[data-canvas-create]");
    await page.click("[data-canvas-create]");
    await page.waitForSelector("[data-canvas-move]", { timeout: 15000 });
    check(boards("_pessoal").length === 1 && registry()[0]?.owner === "_pessoal", "a mind map created without a project is in _pessoal and registered");

    // CP-05: the move needs the confirmation
    await page.click("[data-canvas-move]");
    await page.waitForSelector("[data-own-dest]");
    check(await page.locator("[data-own-dest] option").count() === 2, "destinations are the two projects (the current owner is left out)");
    await page.waitForSelector("[data-own-confirm]");
    check(await page.locator("[data-own-go]").isDisabled(), "CP-05 Mover starts disabled");
    await page.screenshot({ path: path.join(SHOTS, "ownership-dialog.png") });
    await page.check("[data-own-confirm]");
    check(await page.locator("[data-own-go]").isEnabled(), "CP-05 the confirmation enables Mover");
    await page.click("[data-own-cancel]");
    check(boards("_pessoal").length === 1, "Cancelar changes nothing");
    check(await page.locator("[data-own-dest]").count() === 0, "Cancelar closes the dialog");

    // move to alfa
    await page.click("[data-canvas-move]");
    await page.waitForSelector("[data-own-confirm]");
    await page.selectOption("[data-own-dest]", "alfa");
    await page.waitForSelector("[data-own-confirm]");
    await page.check("[data-own-confirm]");
    await page.click("[data-own-go]");
    await page.waitForSelector(".canvas-notice-undo");
    check(boards("_pessoal").length === 0 && boards("alfa").length === 1, "the move relocated the file");
    check(registry()[0]?.owner === "alfa", "the registry owner is now alfa");
    check(await page.locator("[data-canvas-move]").count() === 0, "the item left the catalog");
    await page.screenshot({ path: path.join(SHOTS, "ownership-after-move.png") });

    // CP-07: undo
    await page.click(".canvas-notice-undo");
    await page.waitForSelector("[data-canvas-move]");
    check(boards("_pessoal").length === 1 && boards("alfa").length === 0 && registry()[0]?.owner === "_pessoal", "CP-07 Desfazer put it back");

    // CP-08: copy
    await page.click("[data-canvas-copy]");
    await page.waitForSelector("[data-own-dest]");
    await page.selectOption("[data-own-dest]", "beta");
    await page.waitForFunction(() => document.querySelector("[data-own-preview]")?.textContent?.includes("cópia nova"));
    check(await page.locator("[data-own-confirm]").count() === 0 && await page.locator("[data-own-go]").isEnabled(), "CP-08 a copy asks for no confirmation");
    await page.click("[data-own-go]");
    await page.waitForFunction(() => document.querySelector(".canvas-catalog-notice")?.textContent?.includes("Cópia criada em beta"));
    const rows = registry();
    check(boards("_pessoal").length === 1 && boards("beta").length === 1 && rows.length === 2, "CP-08 the original stays and the copy is in beta");
    check(rows.some((r) => r.owner === "beta" && r.derivedFrom), "CP-08 the copy remembers where it came from");

    check(errors.length === 0, `no page errors${errors.length ? `: ${errors.join(" | ")}` : ""}`);
    check(failed.length === 0, `no failed requests${failed.length ? `: ${failed.join(" | ")}` : ""}`);
    console.log(`screenshots in ${SHOTS}`);
  } finally {
    await browser?.close();
    server.kill();
    await new Promise((r) => setTimeout(r, 800));
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* the database may still be closing */ }
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
