// EP-31.11: the harness-browser MCP server in the Claude chat, opt-in per project.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const { claudeSession } = require("../tools/lib/engines/claude");
const { autoDecision } = require("../tools/lib/engines/claude-browser");
const { saveSwitch } = require("../ui/server/controllers/chat-browser.controller");

const PERM = { chatId: "c1", url: "http://127.0.0.1:1" };

function project(cfg) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "chat-browser-"));
  if (cfg) fs.writeFileSync(path.join(dir, "mcp.json"), JSON.stringify(cfg));
  return dir;
}
const servers = (args) => JSON.parse(args[args.indexOf("--mcp-config") + 1]).mcpServers;
const allowed = (args) => args[args.indexOf("--allowedTools") + 1].split(",");

test("CP-01: off by default, the engine arguments carry no browser", () => {
  const { args } = claudeSession(project(), PERM);
  assert.equal(servers(args)["harness-browser"], undefined);
  assert.ok(!args.join(" ").includes("browser_"));
});

test("CP-02: on, Claude gets the server and the free tools; browser_step is not pre-approved", () => {
  const dir = project({ navegador: true });
  const { args } = claudeSession(dir, PERM);
  const server = servers(args)["harness-browser"];
  assert.equal(server.env.HARNESS_BROWSER_ENGINE, "claude");
  assert.equal(server.env.HARNESS_BROWSER_PROJECT, path.basename(dir));
  assert.ok(allowed(args).includes("mcp__harness-browser__browser_start"));
  assert.ok(!allowed(args).includes("mcp__harness-browser__browser_step"));
  assert.ok(!allowed(args).includes("mcp__harness-browser"), "never the whole server");
});

test("CP-03: only click, press and declared submissions reach the permission card", () => {
  const step = (s) => autoDecision("mcp__harness-browser__browser_step", { id: "bj-1", step: s });
  for (const op of ["goto", "snapshot", "waitFor", "extract", "screenshot", "download", "fill", "select"]) assert.equal(step({ op }), "allow", op);
  for (const s of [{ op: "click" }, { op: "press" }, { op: "click", submits: false }, { op: "fill", submits: true }, { op: "eval" }, undefined]) {
    assert.equal(step(s), null, JSON.stringify(s));
  }
  assert.equal(autoDecision("Bash", { step: { op: "goto" } }), null);
});

test("CP-04: read-only, restricted and runs without the permission card get no browser", () => {
  for (const cfg of [{ navegador: true, modo: "leitura" }, { navegador: true, restrito: true }]) {
    assert.ok(!claudeSession(project(cfg), PERM).args.join(" ").includes("harness-browser"), JSON.stringify(cfg));
  }
  assert.ok(!claudeSession(project({ navegador: true })).args.join(" ").includes("harness-browser"));
});

test("CP-05: the browser can be given to some agents only", () => {
  const dir = project({ navegador: { agentes: ["qa-engineer"] } });
  assert.ok(claudeSession(dir, PERM, "qa-engineer").args.join(" ").includes("harness-browser"));
  assert.ok(!claudeSession(dir, PERM, "ux-ui-designer").args.join(" ").includes("harness-browser"));
  assert.ok(!claudeSession(dir, PERM).args.join(" ").includes("harness-browser"));
});

test("CP-06: the switch routes are registered", () => {
  const { ROUTES } = require("../ui/server/routes");
  for (const method of ["GET", "POST"]) {
    assert.ok(ROUTES.some((r) => r.method === method && typeof r.path !== "string" && r.path.test("/api/project/meu-app/chat-browser")), method);
  }
});

test("CP-06: the switch keeps the rest of mcp.json and never overwrites an unreadable file", () => {
  const dir = project({ modo: "completo", mcpServers: { outro: { command: "node" } } });
  const read = () => JSON.parse(fs.readFileSync(path.join(dir, "mcp.json"), "utf8"));
  saveSwitch(dir, true);
  assert.equal(read().navegador, true);
  assert.ok(read().mcpServers.outro);
  saveSwitch(dir, false);
  assert.equal(read().navegador, undefined);
  fs.writeFileSync(path.join(dir, "mcp.json"), "{ quebrado");
  assert.throws(() => saveSwitch(dir, true));
  assert.equal(fs.readFileSync(path.join(dir, "mcp.json"), "utf8"), "{ quebrado");
});

test("harness-browser answers initialize with the serverInfo clients require", () => {
  const { spawnSync } = require("node:child_process");
  const server = require("node:path").join(__dirname, "..", "tools", "browser-mcp.js");
  const input = `${JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} })}\n`;
  const out = spawnSync(process.execPath, [server], { input, encoding: "utf8", timeout: 10000 });
  const { serverInfo } = JSON.parse(out.stdout.trim()).result;
  assert.equal(serverInfo.name, "harness-browser");
  assert.equal(typeof serverInfo.version, "string");
});

test("the switch replaces a declared harness-browser entry and its blanket approval", () => {
  const declared = { command: "node", args: ["other.js"] };
  const { args } = claudeSession(project({ navegador: true, mcpServers: { "harness-browser": declared } }), PERM);
  const value = (flag) => args[args.indexOf(flag) + 1];
  assert.notDeepEqual(JSON.parse(value("--mcp-config")).mcpServers["harness-browser"].args, ["other.js"]);
  assert.ok(!value("--allowedTools").split(",").includes("mcp__harness-browser"));
});

test("the card names the action, the element and the page of a browser step", async () => {
  const { browserCard } = require("../tools/lib/engines/claude-browser-card");
  const { describe } = require("../tools/lib/permissions");
  const events = [{ type: "step", url: "https://example.com/", snapshot: '- link "Learn more" [ref=e6]:' }];
  const call = async (_m, p) => ({ ok: true, body: p.includes("/events") ? { events } : { job: { startUrl: "https://start.test/" } } });
  const tool = "mcp__harness-browser__browser_step";
  const text = await browserCard(tool, { id: "bj-1", step: { op: "click", target: { ref: "e6" } } }, call);
  assert.equal(text, 'Navegador: clicar link "Learn more". Página: https://example.com/');
  assert.equal(describe("1", tool, { _card: text }).summary, text);
  const down = await browserCard(tool, { id: "bj-1", step: { op: "press", key: "Enter", submits: true } }, async () => ({ ok: false }));
  assert.equal(down, "Navegador: pressionar tecla Enter (envia dados). Página não identificada");
});
