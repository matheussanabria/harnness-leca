// @ts-check
"use strict";
// Configuration snippets that register the harness-browser MCP server in each engine (EP-31.05). Printed only: the
// Harness never writes them into the user's repositories or engine settings on its own.
const path = require("path");

const ENGINES = ["claude", "codex", "gemini", "opencode"];
const SERVER = path.resolve(__dirname, "..", "..", "browser-mcp.js");

/**
 * @param {string} engine
 * @returns {{ engine: string, where: string, text: string } | null}
 */
function engineConfig(engine) {
  if (!ENGINES.includes(engine)) return null;
  const env = { HARNESS_BROWSER_ENGINE: engine };
  const server = SERVER.replace(/\\/g, "/");
  if (engine === "claude") {
    return { engine, where: "project .mcp.json, or projects/<slug>/mcp.json under \"mcpServers\" for the Harness chat",
      text: JSON.stringify({ mcpServers: { "harness-browser": { command: "node", args: [server], env } } }, null, 2) };
  }
  if (engine === "gemini") {
    return { engine, where: ".gemini/settings.json (project) or ~/.gemini/settings.json",
      text: JSON.stringify({ mcpServers: { "harness-browser": { command: "node", args: [server], env } } }, null, 2) };
  }
  if (engine === "opencode") {
    return { engine, where: "opencode.json (project) or ~/.config/opencode/opencode.json",
      text: JSON.stringify({ mcp: { "harness-browser": { type: "local", command: ["node", server], enabled: true, environment: env } } }, null, 2) };
  }
  return { engine, where: "~/.codex/config.toml",
    text: `[mcp_servers.harness-browser]\ncommand = "node"\nargs = [${JSON.stringify(server)}]\nenv = { HARNESS_BROWSER_ENGINE = "codex" }\n` };
}

module.exports = { engineConfig, ENGINES, SERVER };
