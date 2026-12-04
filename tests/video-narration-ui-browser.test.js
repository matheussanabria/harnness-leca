// @ts-check
// EP-30.20: sound controls of the export dialog, the real modules in Chrome over a stubbed API.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const PUBLIC = path.join(__dirname, "..", "ui", "public");

async function tryBrowser() {
  try { return (await require("../tools/atelier-pilot/lib/browser").launchBrowser()).browser; } catch { return null; }
}

/** Opens the dialog for a screen over a stubbed API. @param {any} browser @param {string} screen @param {{ state?: string, failMusic?: number }} [api] */
async function open(browser, screen, api = {}) {
  const host = `<!doctype html><html><body><div class="proto-motion"></div><script type="module">
    import { ctx } from "/js/modules/prototype-atelier-ctx.js";
    import { exportDialogHtml, bindExportDialog, toggleExportDialog } from "/js/modules/prototype-motion-export.js";
    Object.assign(ctx, { slug: "demo", protoId: "meu-video", screen: "${screen}" });
    document.querySelector(".proto-motion").innerHTML = '<button data-motion="export">Exportar</button>' + exportDialogHtml();
    bindExportDialog();
    await toggleExportDialog(true, { duration: 2000, fps: 30, size: { w: 1080, h: 1920 } });
    window.__ready = true;
  </script></body></html>`;
  const page = await browser.newPage();
  /** @type {string[]} */ const calls = [];
  let narrated = false;
  let failures = api.failMusic || 0;
  const narration = () => ({ available: true, approved: true, running: false, error: null, durationMs: 4000, state: narrated ? "ready" : api.state || "none", voice: { id: "sapi", fallbackReason: "o modelo de voz do Piper não foi encontrado" } });
  await page.route("**/*", async (/** @type {any} */ route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin !== "http://harness.test") return route.abort();
    if (url.pathname === "/") return route.fulfill({ contentType: "text/html", body: host });
    if (url.pathname.startsWith("/api/")) {
      calls.push(`${req.method()} ${url.pathname} ${req.postData() || ""}`.trim());
      const json = (/** @type {any} */ body, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
      if (url.pathname.endsWith("/export-formats")) return json({ ok: true, formats: ["webm", "mp4", "gif"] });
      if (url.pathname.endsWith("/motion/music") && failures-- > 0) return json({ error: "falhou" }, 500);
      if (url.pathname.endsWith("/motion/music")) return json({ ok: true, folderFound: true, files: ["calma.wav"] });
      if (url.pathname.endsWith("/narration")) {
        if (req.method() !== "POST") return json({ ok: true, narration: narration() });
        narrated = true;
        return json({ ok: true, narration: { ...narration(), running: true } }, 202);
      }
      return json({ ok: true, job: { id: "abcdef123456", status: "queued", format: "mp4", frame: 0, total: 0 } }, 202);
    }
    const file = path.join(PUBLIC, url.pathname);
    if (!file.startsWith(PUBLIC) || !fs.existsSync(file)) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ contentType: "text/javascript", body: fs.readFileSync(file, "utf8") });
  });
  await page.goto("http://harness.test/");
  await page.waitForFunction(() => /** @type {any} */ (window).__ready === true);
  return { page, calls };
}

test("CP-47 (EP-30.20 CP-07): narrate from the dialog; music without licence blocks the export and says why", async (t) => {
  const browser = await tryBrowser();
  if (!browser) return t.skip("no Chrome or Edge available");
  try {
    const { page, calls } = await open(browser, "video");
    await page.waitForSelector('[data-audio="narrate"]');
    const text = () => page.$eval('[data-export="sound"]', (/** @type {any} */ e) => e.textContent || "");
    assert.match(await text(), /ainda não tem narração/);
    assert.match(await text(), /voz do Windows \(SAPI\) porque o modelo de voz/);
    await page.click('[data-audio="narrate"]');
    await page.waitForFunction(() => /Narração pronta/.test(document.querySelector('[data-export="sound"]')?.textContent || ""), null, { timeout: 8000 });
    assert.equal(await page.isChecked('[data-audio="on"]'), true);
    await page.selectOption('[data-audio="music"]', "calma.wav");
    assert.equal(await page.isDisabled('[data-export-act="start"]'), true);
    assert.match(await text(), /Escolha a licença da música/);
    await page.click('input[value="gif"] + span');
    assert.equal(await page.isDisabled('[data-audio="on"]'), true, "GIF has no sound");
    assert.equal(await page.isDisabled('[data-export-act="start"]'), false);
    await page.click('input[value="mp4"] + span');
    await page.selectOption('[data-audio="licence"]', "cc0");
    await page.click('[data-export-act="start"]');
    await page.waitForSelector('[data-export-act="cancel"]');
    const sent = calls.find((c) => c.includes("/motion/video/export")) || "";
    assert.ok(sent.includes('"audio":true') && sent.includes('"music":{"file":"calma.wav","licence":"cc0"}'), calls.join("\n"));
  } finally {
    await browser.close();
  }
});

test("CP-48 (EP-30.20 CP-08): a screen that is not a video of scenes offers no audio", async (t) => {
  const browser = await tryBrowser();
  if (!browser) return t.skip("no Chrome or Edge available");
  try {
    const { page, calls } = await open(browser, "home");
    await page.waitForSelector('[data-export="summary"]');
    assert.equal(await page.$('[data-audio="on"]'), null);
    assert.equal(await page.isDisabled('[data-export-act="start"]'), false);
    assert.ok(!calls.some((c) => /narration|motion\/music/.test(c)), calls.join("\n"));
  } finally {
    await browser.close();
  }
});

test("a stale narration leaves audio off and says why (EP-30.20)", async (t) => {
  const browser = await tryBrowser();
  if (!browser) return t.skip("no Chrome or Edge available");
  try {
    const { page, calls } = await open(browser, "video", { state: "stale" });
    await page.waitForSelector('[data-audio="on"]');
    assert.deepEqual([await page.isChecked('[data-audio="on"]'), await page.isDisabled('[data-audio="on"]')], [false, true]);
    assert.match(await page.$eval('[data-export="sound"]', (/** @type {any} */ e) => e.textContent || ""), /Sem áudio porque a narração está desatualizada/);
    await page.click('[data-export-act="start"]');
    await page.waitForSelector('[data-export-act="cancel"]');
    assert.ok(!(calls.find((c) => c.includes("/motion/video/export")) || "").includes('"audio"'), calls.join("\n"));
  } finally {
    await browser.close();
  }
});

test("when the audio options fail to load, nothing is exported without sound unless the person chooses it (EP-30.20)", async (t) => {
  const browser = await tryBrowser();
  if (!browser) return t.skip("no Chrome or Edge available");
  try {
    const { page, calls } = await open(browser, "video", { failMusic: 1 });
    await page.waitForSelector('[data-audio="silent"]');
    assert.equal(await page.isDisabled('[data-export-act="start"]'), true);
    await page.click('[data-audio="silent"]');
    assert.equal(await page.isDisabled('[data-export-act="start"]'), false);
    await page.click('[data-audio="retry"]');
    await page.waitForSelector('[data-audio="on"]');
    assert.ok(!calls.some((c) => c.includes("/export {")), "nothing was exported meanwhile");
  } finally {
    await browser.close();
  }
});
