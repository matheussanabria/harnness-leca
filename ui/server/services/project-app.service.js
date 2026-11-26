// @ts-check
// Lightweight resolver for a project's app config (url/command/cwd/routes).
// Split from project.service.js: callers that only need the app URL (e.g. /api/remote/info) must not pay for
// the full project load, which scans every chat and takes seconds.
const fs = require("fs");
const path = require("path");
const { getProjects } = require("../config");
const procManager = require("../../../tools/lib/proc-manager");

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8").replace(/^﻿/, ""));
}

/**
 * App config of a project: app.json, then mcp.json `app`, completed from the project docs.
 * @param {string} slug
 */
function projectApp(slug) {
  const dir = path.join(getProjects(), slug);
  let appConfig = null;
  const appJsonFile = path.join(dir, "app.json");
  if (fs.existsSync(appJsonFile)) {
    try {
      appConfig = readJson(appJsonFile);
    } catch {}
  } else {
    const mcpJsonFile = path.join(dir, "mcp.json");
    if (fs.existsSync(mcpJsonFile)) {
      try {
        const mcpCfg = readJson(mcpJsonFile);
        if (mcpCfg && mcpCfg.app) appConfig = mcpCfg.app;
      } catch {}
    }
  }

  const docs = procManager.extractAppConfigFromDocs(slug);
  if (!appConfig) {
    return {
      name: slug,
      url: docs.url,
      command: docs.command,
      cwd: docs.cwd,
      routes: [{ label: "Início", path: "/" }],
    };
  }
  if ((!appConfig.url || appConfig.url.includes("4200")) && docs.url && !docs.url.includes("4200")) {
    appConfig.url = docs.url;
  }
  if (!appConfig.command && docs.command) appConfig.command = docs.command;
  if (!appConfig.cwd && docs.cwd) appConfig.cwd = docs.cwd;
  return appConfig;
}

module.exports = { projectApp };
