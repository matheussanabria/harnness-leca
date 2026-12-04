// EP-22 side menu, page by page in a real browser (docs/features/menu-lateral/02-bdd.feature).
// Skipped without Chrome. HARNESS_CAPTURE_DIR saves screenshots.
const { PAGES, shellBrowser, capture, measure } = require("./helpers/app-shell-browser");
const test = require("node:test");
const assert = require("node:assert/strict");

const ctx = shellBrowser(test);
const HOME_ACTIONS = ["#btnHostSelector", "#btnConnectMobile", "#presenceStrip", "#btnToggleDesign", "#btnToggleStudio", "[data-shell-primary]", "#act", "#sel"];
const OWN_ITEMS = { inicio: HOME_ACTIONS, "visao-geral": ["#totBadge"], deploy: [".badge-hostinger"] };

for (const target of PAGES) {
  test(`CP-05: ${target.name} keeps brand, project, panels and its own actions in the side menu`, { timeout: 120000 }, async (t) => {
    if (!ctx.browser) return t.skip("no browser available");
    const { page, errors } = await ctx.open(t, { url: target.url });
    await capture(page, `${target.name}-1440`);
    assert.equal(await page.locator(".sb-panel .app-nav-item").count(), 10);
    assert.deepEqual(await page.locator(".sb-panel [aria-current=page]").evaluateAll((els) => els.map((el) => el.getAttribute("href"))), target.current ? [target.current] : []);
    assert.equal(await page.isVisible(".sb-panel .app-brand"), true);
    assert.equal(await page.isVisible(".sb-panel .hp-trigger"), true);
    assert.equal(await page.locator(".sb-foot .pres-item").count(), 4);
    for (const selector of OWN_ITEMS[target.name] || []) assert.equal(await page.locator(`.sb-panel ${selector}`).count(), 1, selector);
    if (target.name === "inicio") {
      for (const selector of ["#btnHostSelector", "#btnConnectMobile", "#btnToggleDesign", "#btnToggleStudio", "[data-shell-primary]"]) {
        assert.equal(await page.isVisible(`.sb-panel ${selector}`), true, selector);
      }
    }
    const size = await measure(page);
    assert.equal(Math.round(size.panel.width), 248);
    if (size.main) assert.ok(size.main.left >= 248 - 0.5, `content starts after the menu (${size.main.left})`);
    t.diagnostic(`${target.name}: content top ${Math.round(size.main?.top ?? -1)} px; page errors: ${errors.join(" | ") || "none"}`);
    assert.deepEqual(errors.filter((e) => /app-shell|sb-|project-picker|presence/.test(e)), []);
  });
}

for (const width of [1440, 1100, 768, 390, 320]) {
  test(`CP-07: every migrated page fits ${width} px with the menu closed and open`, { timeout: 240000 }, async (t) => {
    if (!ctx.browser) return t.skip("no browser available");
    const problems = [];
    for (const target of PAGES) {
      const { page } = await ctx.open(t, { url: target.url, width, height: 800 });
      await page.waitForTimeout(600); // pages poll the server, so the network never goes idle
      const closed = await measure(page);
      await capture(page, `${target.name}-${width}`);
      if (closed.page > width) problems.push(`${target.name}: page ${closed.page}px`);
      if (closed.main && closed.main.right > width + 0.5) problems.push(`${target.name}: content ends at ${Math.round(closed.main.right)}px`);
      if (closed.panel.shown && closed.panel.overflow > 0) problems.push(`${target.name}: menu overflows by ${closed.panel.overflow}px`);
      if (width < 1100) {
        await page.click(width <= 760 ? ".sb-open" : ".sb-collapse");
        await page.waitForTimeout(250);
        const open = await measure(page);
        await capture(page, `${target.name}-${width}-aberto`);
        if (open.page > width) problems.push(`${target.name} open: page ${open.page}px`);
        if (!open.panel.shown || open.panel.left < -0.5 || open.panel.right > width) problems.push(`${target.name} open: menu ${Math.round(open.panel.left)}..${Math.round(open.panel.right)}`);
        if (open.panel.overflow > 0) problems.push(`${target.name} open: menu overflows by ${open.panel.overflow}px`);
      }
    }
    assert.deepEqual(problems, []);
  });
}

test("CP-14: when the side menu module fails, every page keeps the current header", { timeout: 180000 }, async (t) => {
  if (!ctx.browser) return t.skip("no browser available");
  for (const target of PAGES) {
    const { page } = await ctx.open(t, { url: target.url, wait: false, before: (p) => p.route("**/js/shared/app-shell.js", (route) => route.abort()) });
    await page.waitForSelector("header.app-header .app-nav");
    assert.equal(await page.locator(".sb-panel").count(), 0, target.name);
    assert.equal(await page.locator("header.app-header .app-nav-item").count(), 10, target.name);
    assert.equal(await page.isVisible("header.app-header .app-nav"), true, target.name);
    if (target.name === "inicio") {
      await page.waitForSelector("header.app-header .hp-trigger");
      assert.equal(await page.isVisible("#btnToggleStudio"), true);
      await capture(page, "reserva-inicio-1440");
    }
  }
});
