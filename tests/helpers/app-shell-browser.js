// Shared setup of the side menu browser tests (EP-22): a temporary harness root, the real server and a real browser.
// Require it before anything from ui/server: it points the server at the temporary root.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const REPO = path.join(__dirname, "..", "..");
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "harness-shell-e2e-"));
const PROJECTS = path.join(TMP, "projects");
process.env.HARNESS_ROOT = TMP;
process.env.HARNESS_PROJECTS_DIR = PROJECTS;
process.env.HARNESS_DB_PATH = path.join(TMP, "h.sqlite");
fs.mkdirSync(path.join(TMP, "global"), { recursive: true });
fs.copyFileSync(path.join(REPO, "global", "project-taxonomy.json"), path.join(TMP, "global", "project-taxonomy.json"));
for (const slug of ["alpha-inicial", "meus-treinos", "plataforma"]) {
  fs.mkdirSync(path.join(PROJECTS, slug, "chats"), { recursive: true });
  fs.writeFileSync(path.join(PROJECTS, slug, "project-meta.json"), JSON.stringify({ schema: 1, tags: [], pinned: false, archived: false, updatedAt: null }));
}
fs.writeFileSync(path.join(PROJECTS, ".active"), "alpha-inicial\n");

/** Every page with the side menu: path and the id that must be marked as current (Home has no panel of its own). */
const PAGES = [
  { name: "inicio", url: "/?p=alpha-inicial", current: null },
  { name: "recursos", url: "/funcionalidades", current: "/funcionalidades" },
  { name: "visao-geral", url: "/overview", current: "/overview" },
  { name: "diario", url: "/diario", current: "/diario" },
  { name: "conversas", url: "/conversas", current: "/conversas" },
  { name: "consumo", url: "/consumo", current: "/consumo" },
  { name: "catalogo", url: "/catalogo", current: "/catalogo" },
  { name: "deploy", url: "/deploy", current: "/deploy" },
  { name: "projetos", url: "/projetos", current: "/projetos" },
];

/** @param {import("node:test")} test */
function shellBrowser(test) {
  const ctx = { browser: /** @type {any} */ (null), base: "" };
  let server;
  test.before(async () => {
    try {
      const { launchBrowser } = require("../../tools/atelier-pilot/lib/browser");
      ctx.browser = (await launchBrowser()).browser;
    } catch {
      return;
    }
    const { createServer } = require("../../ui/server");
    server = createServer();
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    ctx.base = `http://127.0.0.1:${server.address().port}`;
  });
  test.after(async () => {
    try { await ctx.browser?.close(); } catch { /* already gone */ }
    server?.closeAllConnections();
    server?.close();
    try { fs.rmSync(TMP, { recursive: true, force: true }); } catch { /* Windows may hold a handle */ }
  });

  /** Opens a page in a new context and waits for the side menu and the project button. */
  ctx.open = async (t, { url, width = 1440, height = 900, before, wait = true, ...options }) => {
    const context = await ctx.browser.newContext({ viewport: { width, height }, ...options });
    t.after(() => context.close());
    const page = await context.newPage();
    // The CDN stylesheet delays the "load" event on a slow network; only screenshots need its icons.
    if (!process.env.HARNESS_CAPTURE_DIR) await page.route(/^https:/, (route) => route.fulfill({ contentType: "text/css", body: "" }));
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    if (before) await before(page);
    await page.goto(`${ctx.base}${url}`);
    if (wait) {
      await page.waitForSelector("header.app-shell .hp-trigger", { state: "attached", timeout: 90000 }); // cold start in a full run
      await page.waitForFunction(() => /alpha-inicial|meus-treinos|plataforma/.test(document.querySelector(".hp-trigger__name")?.textContent || ""));
      if (url.startsWith("/?")) await page.waitForSelector("#btnHostSelector", { state: "attached" });
    }
    return { page, errors };
  };
  return ctx;
}

const capture = async (page, name) => {
  if (process.env.HARNESS_CAPTURE_DIR) await page.screenshot({ path: path.join(process.env.HARNESS_CAPTURE_DIR, `${name}.png`) });
};

/** Anything wider than the window: the page, the body, or the main content, even when overflow-x hides it. */
const measure = (page) => page.evaluate(() => {
  const main = document.querySelector("main")?.getBoundingClientRect();
  const panel = document.querySelector(".sb-panel");
  const box = panel.getBoundingClientRect();
  return {
    page: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
    main: main && main.width ? { left: main.left, right: main.right, top: main.top } : null,
    panel: { shown: getComputedStyle(panel).display !== "none", left: box.left, right: box.right, width: box.width, overflow: panel.scrollWidth - panel.clientWidth },
    client: document.documentElement.clientWidth,
  };
});

module.exports = { PAGES, PROJECTS, shellBrowser, capture, measure };
