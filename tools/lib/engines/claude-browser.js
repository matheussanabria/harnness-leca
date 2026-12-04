// @ts-check
"use strict";
// Connects the harness-browser MCP server to the Claude chat (EP-31.11). Opt-in per project through
// projects/<slug>/mcp.json: "navegador": true, or { "agentes": ["qa-engineer"] } to give it to some agents only.
// Read-only and restricted projects never get it, nor does a run without the permission card (nobody could approve).
const fs = require("fs");
const path = require("path");

const SERVER_NAME = "harness-browser";
const SERVER_FILE = path.join(__dirname, "..", "..", "browser-mcp.js");
// browser_step is left out on purpose: it reaches the permission card, which decides by the step (needsApproval).
const FREE_TOOLS = ["browser_start", "browser_snapshot", "browser_status", "browser_events", "browser_finish", "browser_evidence", "browser_cancel", "browser_list"];
// Steps that cannot send a form by themselves. click and press can, whatever the step declares, so they ask.
const FREE_OPS = new Set(["goto", "snapshot", "waitFor", "extract", "screenshot", "download", "fill", "select"]);

/** @param {string} projDir @returns {any} the "navegador" key of mcp.json, or false */
function browserSetting(projDir) {
  try {
    return JSON.parse(fs.readFileSync(path.join(projDir, "mcp.json"), "utf8").replace(/^﻿/, "")).navegador || false;
  } catch {
    return false;
  }
}

/** @param {any} setting @param {string} [agent] */
function enabledFor(setting, agent) {
  if (setting === true) return true;
  return Boolean(setting && Array.isArray(setting.agentes) && agent && setting.agentes.includes(agent));
}

/**
 * MCP server and pre-approved tools for one chat run, or null when this run gets no browser.
 * @param {{ projDir: string, modo: string, restrito: boolean, hasPermissionCard: boolean, agent?: string, declared?: string[] }} o
 */
function browserForChat({ projDir, modo, restrito, hasPermissionCard, agent, declared = [] }) {
  if (modo !== "completo" || restrito || !hasPermissionCard) return null;
  if (declared.includes(SERVER_NAME)) return null; // the project already declares its own entry
  if (!enabledFor(browserSetting(projDir), agent)) return null;
  const env = { HARNESS_BROWSER_ENGINE: "claude", HARNESS_BROWSER_PROJECT: path.basename(projDir), ...(agent ? { HARNESS_BROWSER_AGENT_ID: agent } : {}) };
  return {
    name: SERVER_NAME,
    server: { command: process.execPath, args: [SERVER_FILE], env },
    allowed: FREE_TOOLS.map((t) => `mcp__${SERVER_NAME}__${t}`),
  };
}

/**
 * Decides a permission request before the card is shown: "allow" for a browser step that cannot send data, null to ask
 * the person.
 * @param {string} tool @param {any} input @returns {"allow" | null}
 */
function autoDecision(tool, input) {
  if (tool !== `mcp__${SERVER_NAME}__browser_step`) return null;
  const step = input && input.step;
  if (!step || step.submits || !FREE_OPS.has(step.op)) return null;
  return "allow";
}

module.exports = { browserForChat, browserSetting, enabledFor, autoDecision, SERVER_NAME, FREE_TOOLS };
