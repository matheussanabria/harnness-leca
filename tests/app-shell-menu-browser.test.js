// EP-22 side menu behaviour in a real browser (docs/features/menu-lateral/02-bdd.feature): collapse, drawer,
// tablet and lying phone, project switching, touch targets and the host popover. Skipped without Chrome.
const { PROJECTS, shellBrowser, capture } = require("./helpers/app-shell-browser");
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ctx = shellBrowser(test);
const shell = (page) => page.evaluate(() => {
  const header = document.querySelector("header.app-shell");
  const panel = header.querySelector(".sb-panel");
  const box = panel.getBoundingClientRect();
  return {
    layout: document.documentElement.dataset.shell, mode: header.dataset.mode, open: header.dataset.open, rail: header.classList.contains("is-rail"),
    shown: getComputedStyle(panel).display !== "none", left: box.left, width: Math.round(box.width),
    padding: getComputedStyle(document.body).paddingLeft, role: panel.getAttribute("role"),
  };
});
const focusedInMenu = (page) => page.evaluate(() => Boolean(document.activeElement?.closest(".sb-panel")));
const focusedClass = (page) => page.evaluate(() => document.activeElement?.className || "");
const settle = (page) => page.waitForTimeout(250);
const activeProject = () => fs.readFileSync(path.join(PROJECTS, ".active"), "utf8").trim();

test("CP-06: collapsing survives a reload and keeps the accessible names", { timeout: 120000 }, async (t) => {
  if (!ctx.browser) return t.skip("no browser available");
  const { page } = await ctx.open(t, { url: "/consumo" });
  await page.click(".sb-collapse");
  await settle(page);
  assert.deepEqual([(await shell(page)).layout, (await shell(page)).width, (await shell(page)).padding], ["rail", 64, "64px"]);
  await page.reload();
  await page.waitForSelector("header.app-shell.is-rail .hp-trigger");
  await settle(page);
  await capture(page, "consumo-recolhida-1440");
  assert.equal((await shell(page)).width, 64);
  assert.equal(await page.getByRole("link", { name: "Diário", exact: true }).count(), 1);
  assert.equal(await page.getAttribute('.app-nav-item[href="/diario"]', "title"), "Diário");
  assert.equal(await page.getAttribute(".sb-collapse", "aria-label"), "Expandir menu");
  await page.goto(`${ctx.base}/?p=alpha-inicial`);
  await page.waitForSelector("#btnHostSelector", { state: "attached" });
  await settle(page);
  await capture(page, "inicio-recolhida-1440");
  assert.equal((await shell(page)).layout, "rail", "one preference for every page");
  assert.equal(await page.isVisible(".sb-panel #btnToggleStudio"), true);
  await page.click(".sb-collapse");
  await page.reload();
  await page.waitForSelector("header.app-shell .hp-trigger");
  assert.equal((await shell(page)).layout, "full");
  assert.match(await page.getAttribute('.app-nav-item[href="/diario"]', "title"), /^Diário de atividade/, "with labels the tooltip describes");
});

test("CP-08: the phone drawer opens from the left, traps the focus and gives it back, keyboard only", { timeout: 120000 }, async (t) => {
  if (!ctx.browser) return t.skip("no browser available");
  const { page } = await ctx.open(t, { url: "/diario", width: 390, height: 844 });
  assert.equal((await shell(page)).shown, false);
  assert.equal(await page.isVisible(".sb-bar .hp-trigger"), true, "the project button lives in the top bar");
  await page.keyboard.press("Tab");
  assert.match(await focusedClass(page), /sb-open/, "the menu button is the first stop");
  await page.keyboard.press("Enter");
  await settle(page);
  const open = await shell(page);
  assert.deepEqual([open.shown, open.left, open.width, open.role], [true, 0, 320, "dialog"]);
  assert.equal(await page.getAttribute(".sb-open", "aria-expanded"), "true");
  assert.equal(await page.isVisible(".sb-panel .hp-trigger"), true, "the project button moves into the drawer");
  assert.equal(await page.evaluate(() => document.querySelector("main").inert), true);
  assert.match(await focusedClass(page), /sb-collapse/);
  await capture(page, "diario-gaveta-390");
  const seen = new Set();
  for (let i = 0; i < 16; i += 1) {
    await page.keyboard.press("Tab");
    assert.equal(await focusedInMenu(page), true, `Tab ${i} left the menu`);
    seen.add(await page.evaluate(() => document.activeElement.getAttribute("href") || document.activeElement.className));
  }
  for (const href of ["/overview", "/escritorio", "/deploy"]) assert.ok(seen.has(href), href);
  await page.keyboard.press("Shift+Tab");
  assert.equal(await focusedInMenu(page), true);
  await page.keyboard.press("Escape");
  assert.equal((await shell(page)).shown, false);
  assert.match(await focusedClass(page), /sb-open/);
  assert.equal(await page.evaluate(() => document.querySelector("main").inert), false);
  assert.equal(await page.isVisible(".sb-bar .hp-trigger"), true);
});

test("CP-09: on a tablet the full menu covers the rail without pushing the page", { timeout: 120000 }, async (t) => {
  if (!ctx.browser) return t.skip("no browser available");
  const { page } = await ctx.open(t, { url: "/overview", width: 768, height: 900 });
  const closed = await shell(page);
  assert.deepEqual([closed.mode, closed.layout, closed.rail, closed.width, closed.padding], ["tablet", "rail", true, 64, "64px"]);
  const mainLeft = () => page.evaluate(() => document.querySelector("main").getBoundingClientRect().left);
  const before = await mainLeft();
  await page.click(".sb-collapse");
  await settle(page);
  const open = await shell(page);
  assert.deepEqual([open.open, open.rail, open.width, open.padding], ["true", false, 248, "64px"]);
  assert.equal(await mainLeft(), before);
  await capture(page, "visao-geral-menu-768");
  await page.mouse.click(700, 500); // the veil
  assert.equal((await shell(page)).open, "false");
  await page.click(".sb-collapse");
  await page.keyboard.press("Escape");
  assert.match(await focusedClass(page), /sb-collapse/);
  await page.click(".sb-collapse");
  await page.click(".sb-collapse");
  assert.equal((await shell(page)).open, "false");
  await page.click(".sb-collapse");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForFunction(() => document.documentElement.dataset.shell === "full");
  assert.equal(await page.evaluate(() => document.querySelector("main").inert), false, "a resize closes the menu");
});

test("CP-10: a lying phone keeps a side rail and the open menu reaches every item", { timeout: 120000 }, async (t) => {
  if (!ctx.browser) return t.skip("no browser available");
  const { page } = await ctx.open(t, { url: "/?p=alpha-inicial", width: 568, height: 320, wait: false });
  await page.waitForSelector("header.app-shell.is-rail", { state: "attached" });
  await page.waitForSelector("#btnHostSelector", { state: "attached" });
  const closed = await shell(page);
  assert.deepEqual([closed.mode, closed.layout, closed.width], ["landscape", "rail", 64]);
  assert.equal(await page.isVisible(".sb-bar"), false);
  await capture(page, "inicio-deitado-568");
  await page.click(".sb-collapse");
  await settle(page);
  await capture(page, "inicio-deitado-568-aberto");
  for (const selector of [".sb-panel .hp-trigger", '.app-nav-item[href="/escritorio"]', "#btnToggleStudio", "[data-shell-primary]", ".sb-foot .pres-item"]) {
    const target = page.locator(selector).first();
    await target.scrollIntoViewIfNeeded();
    const box = await target.boundingBox();
    assert.ok(box && box.y >= 0 && box.y + box.height <= 320.5, `${selector} can be scrolled into view`);
  }
});

test("CP-11: on a screen without a project list Ctrl+K opens Home on the choice, also the current one", { timeout: 180000 }, async (t) => {
  if (!ctx.browser) return t.skip("no browser available");
  for (const url of ["/overview", "/diario", "/conversas", "/consumo", "/catalogo", "/deploy"]) {
    const { page } = await ctx.open(t, { url });
    await page.keyboard.press("Control+k");
    await page.waitForSelector(".hp-dialog[open] .hp-chips");
    assert.equal(await page.locator(".hp-dialog[open]").count(), 1);
    await page.keyboard.type("meus");
    await page.keyboard.press("Enter");
    await page.waitForURL((u) => u.pathname === "/" && u.searchParams.get("p") === "meus-treinos");
    await page.waitForFunction(() => document.querySelector("#sel")?.value === "meus-treinos");
  }
  assert.equal(activeProject(), "meus-treinos");
  const { page } = await ctx.open(t, { url: "/consumo?p=plataforma" });
  assert.equal(await page.textContent(".hp-trigger__name"), "plataforma");
  await page.click(".sb-panel .hp-trigger");
  await page.click('.hp-option[data-slug="plataforma"]');
  await page.waitForURL((u) => u.pathname === "/" && u.searchParams.get("p") === "plataforma");
});

test("CP-12: the launcher keeps its own Ctrl+K; the menu button and slash still open the picker", { timeout: 120000 }, async (t) => {
  if (!ctx.browser) return t.skip("no browser available");
  const { page } = await ctx.open(t, { url: "/funcionalidades" });
  await page.keyboard.press("Control+k");
  assert.equal(await page.locator(".hp-dialog[open]").count(), 0);
  assert.equal(await page.isVisible(".sb-panel .hp-kbd"), false, "no shortcut hint it does not honour");
  await page.click(".sb-panel .hp-trigger");
  await page.waitForSelector(".hp-dialog[open]");
  await page.keyboard.press("Escape");
});

test("CP-13: Home keeps its actions; on a phone the drawer closes after them and the project switches in place", { timeout: 180000 }, async (t) => {
  if (!ctx.browser) return t.skip("no browser available");
  const { page, errors } = await ctx.open(t, { url: "/?p=alpha-inicial", width: 390, height: 844 });
  assert.equal(await page.isVisible(".sb-talk"), true);
  await page.waitForFunction(() => document.querySelectorAll(".sb-dots .sb-dot").length === 3);
  await capture(page, "inicio-390-barra");
  await page.click(".sb-open");
  await settle(page);
  await capture(page, "inicio-390-gaveta");
  await page.click("#btnConnectMobile");
  assert.equal((await shell(page)).shown, false, "the drawer closes after an action");
  await page.waitForSelector("dialog[open]");
  assert.equal(await page.evaluate(() => Boolean(document.activeElement.closest("dialog[open]"))), true, "the dialog keeps the focus");
  await page.keyboard.press("Escape");
  await page.click(".sb-talk");
  await page.waitForSelector("#chatDlg[open]");
  await page.evaluate(() => document.querySelector("#chatDlg").close());
  await page.click(".sb-open");
  await page.click(".sb-panel .hp-trigger");
  await page.waitForSelector(".hp-dialog[open] .hp-chips");
  await page.click('.hp-option[data-slug="plataforma"]');
  await page.waitForFunction(() => new URL(location.href).searchParams.get("p") === "plataforma");
  assert.equal((await shell(page)).shown, false);
  assert.equal(await page.textContent(".sb-bar .hp-trigger__name"), "plataforma");
  await page.click(".sb-open");
  await page.click("#btnToggleDesign");
  await page.waitForSelector("#designWorkspace", { state: "visible" });
  await capture(page, "inicio-390-scrum");
  assert.equal((await shell(page)).shown, false);
  t.diagnostic(`page errors: ${errors.join(" | ") || "none"}`);
});

test("CP-15: 44 px targets in the open menu and no animation with reduced motion", { timeout: 120000 }, async (t) => {
  if (!ctx.browser) return t.skip("no browser available");
  const { page } = await ctx.open(t, { url: "/?p=alpha-inicial", width: 320, height: 700, reducedMotion: "reduce", hasTouch: true });
  const sizes = (root) => page.evaluate((scope) => [...document.querySelectorAll(`${scope} a, ${scope} button`)]
    .filter((el) => el.getClientRects().length)
    .map((el) => { const r = el.getBoundingClientRect(); return { name: el.getAttribute("aria-label") || el.textContent.trim() || el.className, w: Math.round(r.width), h: Math.round(r.height) }; })
    .filter((s) => s.h < 44 || s.w < 32), root);
  assert.deepEqual(await sizes(".sb-bar"), [], "top bar");
  await page.click(".sb-open");
  assert.deepEqual(await sizes(".sb-panel"), [], "drawer");
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector(".sb-panel")).animationName), "none");
  await capture(page, "inicio-320-gaveta");
  await page.setViewportSize({ width: 768, height: 900 });
  await page.waitForFunction(() => document.documentElement.dataset.shell === "rail");
  assert.deepEqual(await sizes(".sb-panel"), [], "tablet rail");
});

test("CP-16: the host popover stays inside the window and Esc closes only it", { timeout: 120000 }, async (t) => {
  if (!ctx.browser) return t.skip("no browser available");
  const { page } = await ctx.open(t, { url: "/?p=alpha-inicial", width: 390, height: 640 });
  await page.click(".sb-open");
  await settle(page);
  await page.click("#btnHostSelector");
  await page.waitForSelector(".host-panel [data-host-form]");
  await settle(page);
  assert.equal((await shell(page)).shown, true, "opening the popover keeps the drawer");
  const box = await page.locator(".host-panel").boundingBox();
  await capture(page, "inicio-390-hosts");
  assert.ok(box.x >= 0 && box.x + box.width <= 390.5 && box.y >= 0 && box.y + box.height <= 640.5, JSON.stringify(box));
  await page.click('.host-panel input[name="name"]');
  await page.keyboard.press("Escape");
  assert.equal(await page.isVisible(".host-panel"), false);
  assert.equal((await shell(page)).shown, true, "the drawer is still open");
  await page.keyboard.press("Escape");
  assert.equal((await shell(page)).shown, false);
});

test("CP-19: the diagram screen starts as a rail and leaves the saved preference alone", { timeout: 120000 }, async (t) => {
  if (!ctx.browser) return t.skip("no browser available");
  const { page } = await ctx.open(t, { url: "/?p=alpha-inicial#/canvas-diagram" });
  await page.waitForSelector("header.app-shell .hp-trigger", { state: "attached" });
  await settle(page);
  assert.equal((await shell(page)).layout, "rail");
  await page.click(".sb-collapse");
  await settle(page);
  assert.equal((await shell(page)).layout, "full");
  assert.equal(await page.evaluate(() => localStorage.getItem("harness_sidebar_collapsed")), null);
  await page.goto(`${ctx.base}/consumo`);
  await page.waitForSelector("header.app-shell .hp-trigger");
  await settle(page);
  assert.equal((await shell(page)).layout, "full");
});
