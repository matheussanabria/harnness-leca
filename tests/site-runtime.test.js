// @ts-check
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { keepSite, serveSiteFile, buildRunDocument } = require("../ui/server/services/site-native/site-runtime.service.js");
const { launchBrowser } = require("../tools/atelier-pilot/lib/browser.js");

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "srt-"));

/** A kept site with a module script, an asset and storage use, inside a project folder. */
function projectWithSite() {
  const site = tmp();
  fs.writeFileSync(path.join(site, "index.html"), '<!DOCTYPE html><html><head><link rel="stylesheet" href="app.css"></head><body><p id="out">idle</p><script type="module" src="main.js"></script><script>window.inlineRan = true</script></body></html>');
  fs.writeFileSync(path.join(site, "app.css"), "p{color:red}");
  fs.writeFileSync(path.join(site, "dado.js"), 'export const nome = "Vale";');
  fs.writeFileSync(path.join(site, "main.js"), 'import { nome } from "./dado.js"; localStorage.setItem("k", nome); document.cookie = "a=1"; document.getElementById("out").textContent = localStorage.getItem("k") + "|" + (confirm("x") ? "sim" : "nao");');
  const project = tmp();
  const proto = path.join(project, "design", "prototypes", "demo-nativo");
  fs.mkdirSync(proto, { recursive: true });
  fs.writeFileSync(path.join(proto, "proto.json"), JSON.stringify({ id: "demo-nativo", metadata: { engine: "site-native-import" } }));
  keepSite(site, proto);
  return { project, proto };
}

test("CP-22: the kept site is marked in proto.json and copied under site/", () => {
  const { proto } = projectWithSite();
  const meta = JSON.parse(fs.readFileSync(path.join(proto, "proto.json"), "utf8")).metadata;
  assert.deepEqual(meta.site, { entry: "index.html" });
  assert.equal(meta.engine, "site-native-import");
  assert.ok(fs.existsSync(path.join(proto, "site", "main.js")));
});

test("CP-23: the run document gets the shim and nonce, assets allow CORS, nothing outside site/ is served", () => {
  const { project } = projectWithSite();
  const entry = serveSiteFile(project, "demo-nativo", "");
  assert.equal(entry.status, 200);
  const nonce = /nonce-([0-9a-f]+)/.exec(entry.headers["Content-Security-Policy"])?.[1];
  assert.ok(nonce);
  assert.match(String(entry.body), /localStorage/);
  assert.match(String(entry.body), new RegExp(`<script nonce="${nonce}">window.inlineRan`));
  const asset = serveSiteFile(project, "demo-nativo", "main.js");
  assert.equal(asset.headers["Access-Control-Allow-Origin"], "*");
  assert.equal(asset.headers["Content-Type"], "text/javascript");
  assert.equal(serveSiteFile(project, "demo-nativo", "../proto.json").status, 404);
  assert.equal(serveSiteFile(project, "demo-nativo", "%2e%2e/proto.json").status, 404);
  assert.equal(serveSiteFile(project, "../demo-nativo", "").status, 404);
  assert.match(buildRunDocument("<p>x</p><script>a()</script>", "N"), /^<script nonce="N">/);
});

test("CP-24: in a sandboxed iframe the site runs its modules with in-memory storage", async () => {
  const { project } = projectWithSite();
  const srv = http.createServer((req, res) => {
    const m = /\/site\/(.*)$/.exec(req.url || "");
    if (!m) { res.setHeader("content-type", "text/html"); return res.end('<iframe id="f" sandbox="allow-scripts" src="/api/x/design/prototypes/demo-nativo/site/"></iframe>'); }
    const out = serveSiteFile(project, "demo-nativo", decodeURIComponent(m[1].split("?")[0]));
    for (const [k, v] of Object.entries(out.headers)) res.setHeader(k, v);
    res.writeHead(out.status);
    res.end(out.body);
  }).listen(0, "127.0.0.1");
  await new Promise((r) => srv.once("listening", r));
  const { browser } = await launchBrowser();
  try {
    const page = await browser.newPage();
    await page.goto(`http://127.0.0.1:${/** @type {any} */ (srv.address()).port}/`);
    const frame = await (await page.waitForSelector("#f")).contentFrame();
    await frame?.waitForFunction(() => document.getElementById("out")?.textContent !== "idle", null, { timeout: 8000 });
    assert.equal(await frame?.evaluate(() => document.getElementById("out")?.textContent), "Vale|sim");
    assert.equal(await frame?.evaluate(() => /** @type {any} */ (window).inlineRan), true);
  } finally {
    await Promise.race([browser.close().catch(() => {}), new Promise((r) => setTimeout(r, 3000))]);
    srv.close();
  }
});

test("CP-26: the server accepts Origin null only for GET of the kept site files", () => {
  const { hostOk } = require("../ui/server/config.js");
  const req = (method, url, origin = "null", host = "127.0.0.1:4321") => ({ method, url, headers: { host, origin } });
  const site = "/api/project/p/design/prototypes/demo-nativo/site/js/main.js";
  assert.equal(hostOk(req("GET", site)), true);
  assert.equal(hostOk(req("POST", site)), false);
  assert.equal(hostOk(req("GET", "/api/project/p/design/prototypes/demo-nativo")), false);
  assert.equal(hostOk(req("GET", "/api/project/p/chats")), false);
  assert.equal(hostOk(req("GET", site, "null", "evil.example")), false);
  assert.equal(hostOk(req("GET", site, "http://evil.example")), false);
});
