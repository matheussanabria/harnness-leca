// EP-26.09 CP-01: the active Design tab uses theme tokens, so its label stays readable in the light theme.
// Static check of the rule plus a real-browser check with prefers-color-scheme: light when Chrome is available.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const CSS = fs.readFileSync(path.join(__dirname, "../ui/public/css/design/01-design-area-design.css"), "utf8");
const rule = (selector) => {
  const at = CSS.indexOf(`${selector} {`);
  return at < 0 ? "" : CSS.slice(at, CSS.indexOf("}", at));
};

test("CP-01: the active tab rule takes its text colour from the theme", () => {
  const active = rule(".design-nav-tab.active");
  assert.ok(active, "rule exists");
  assert.match(active, /color:\s*var\(--text\)/);
  assert.doesNotMatch(active, /color:\s*#fff/i);
});

test("CP-01: in a real browser with the light theme the active tab label has 4.5:1 or more", { timeout: 120000 }, async (t) => {
  let browser;
  try {
    browser = (await require("../tools/atelier-pilot/lib/browser").launchBrowser()).browser;
  } catch {
    return t.skip("no browser available");
  }
  const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "harness-tab-theme-"));
  process.env.HARNESS_DB_PATH = path.join(TMP, "h.sqlite");
  process.env.HARNESS_PROJECTS_DIR = path.join(TMP, "projects");
  fs.mkdirSync(path.join(TMP, "projects", "e2e-aba"), { recursive: true });
  const server = require("../ui/server").createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: "light" });
    await page.goto(`http://127.0.0.1:${server.address().port}/carrosseis?p=e2e-aba`);
    await page.waitForSelector(".design-nav-tab.active", { timeout: 60000 });
    const { fg, bg } = await page.evaluate(() => {
      const tab = document.querySelector(".design-nav-tab.active");
      // The first opaque background up the tree: a translucent tint is drawn over it, not instead of it.
      const opaque = (c) => {
        const a = c.match(/[\d.]+/g);
        return a && (a.length < 4 || Number(a[3]) === 1) && c !== "transparent";
      };
      let node = tab;
      let back = "rgb(255, 255, 255)";
      while (node) {
        const c = getComputedStyle(node).backgroundColor;
        if (opaque(c)) {
          back = c;
          break;
        }
        node = node.parentElement;
      }
      return { fg: getComputedStyle(tab).color, bg: back };
    });
    const lum = (css) => {
      const [r, g, b] = css
        .match(/[\d.]+/g)
        .slice(0, 3)
        .map((v) => {
          const x = Number(v) / 255;
          return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
        });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const [hi, lo] = [lum(fg), lum(bg)].sort((a, b) => b - a);
    assert.ok((hi + 0.05) / (lo + 0.05) >= 4.5, `active tab ${fg} on ${bg}`);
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
