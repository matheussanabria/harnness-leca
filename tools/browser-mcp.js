#!/usr/bin/env node
// @ts-check
// harness-browser: stdio MCP server that lets any agent (Claude Code, Codex, Gemini, OpenCode, OpenBot or another MCP
// client) start and drive browser automations in the Harness engine host (EP-31.05, ADR-022 decision 4).
// No dependencies: MCP over stdio is JSON-RPC, one message per line (same as tools/permission-mcp.js).
//
//   node tools/browser-mcp.js                    run the server (an engine starts it)
//   node tools/browser-mcp.js --config <engine>  print the snippet that registers it in claude|codex|gemini|opencode
//
// Environment: HARNESS_BROWSER_ENGINE (claude|codex|gemini|opencode|external) and HARNESS_BROWSER_AGENT_ID name who
// asks; HARNESS_ENGINE_HOST_URL and HARNESS_ENGINE_HOST_TOKEN_FILE point at another host (tests).
const readline = require("readline");
const { TOOLS, callTool } = require("./lib/browser-mcp/tools");
const { engineConfig, ENGINES } = require("./lib/browser-mcp/engine-config");
const { version } = require("../package.json");

const reply = (/** @type {object} */ msg) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...msg }) + "\n");

/** @param {any} m */
async function handle(m) {
  const { id, method, params } = m;
  if (method === "initialize") {
    return reply({ id, result: { protocolVersion: (params && params.protocolVersion) || "2024-11-05", capabilities: { tools: {} }, serverInfo: { name: "harness-browser", version } } });
  }
  if (method === "ping") return reply({ id, result: {} });
  if (method === "tools/list") return reply({ id, result: { tools: TOOLS } });
  if (method === "tools/call") {
    const result = await callTool(String(params && params.name), (params && params.arguments) || {});
    if (!result) return reply({ id, error: { code: -32602, message: `unknown tool: ${params && params.name}` } });
    return reply({ id, result });
  }
  if (id !== undefined) reply({ id, error: { code: -32601, message: `method not supported: ${method}` } }); // notifications are ignored
}

function printConfig() {
  const engine = process.argv[process.argv.indexOf("--config") + 1] || "";
  const cfg = engineConfig(engine);
  if (!cfg) {
    console.error(`usage: node tools/browser-mcp.js --config <${ENGINES.join("|")}>`);
    process.exitCode = 2;
    return;
  }
  console.log(`# harness-browser for ${cfg.engine}: add to ${cfg.where}\n${cfg.text}`);
}

if (process.argv.includes("--config")) {
  printConfig();
} else {
  readline.createInterface({ input: process.stdin }).on("line", (line) => {
    if (!line.trim()) return;
    let m;
    try { m = JSON.parse(line); } catch { return; }
    handle(m).catch((e) => { if (m && m.id !== undefined) reply({ id: m.id, error: { code: -32603, message: String(e && e.message) } }); });
  });
}
