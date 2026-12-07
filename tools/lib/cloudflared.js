// @ts-check
"use strict";
// Cloudflare Quick Tunnel helpers shared by `tools/tunnel.js` (CLI) and the in-app share tunnel.
const { spawn, execSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const URL_RE = /https:\/\/[a-zA-Z0-9-]+\.trycloudflare\.com/;

/** Finds a native cloudflared binary on PATH or in the cache that `untun` fills. @returns {string | null} */
function findCloudflaredBinary() {
  try {
    const cmd = process.platform === "win32" ? "where cloudflared" : "which cloudflared";
    const out = execSync(cmd, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    if (out) return out.split(/\r?\n/)[0];
  } catch {}
  const cache = path.join(os.tmpdir(), "node-untun");
  if (fs.existsSync(cache)) {
    try {
      const isWin = process.platform === "win32";
      const exe = fs.readdirSync(cache).find((f) => f.startsWith("cloudflared") && (isWin ? f.endsWith(".exe") : true));
      if (exe) return path.join(cache, exe);
    } catch {}
  }
  return null;
}

/**
 * Starts a quick tunnel to a local port and reports the public URL once cloudflared prints it.
 * @param {number} port
 * @param {{ onUrl: (url: string) => void, onExit: (code: number | null, logs: string[]) => void }} handlers
 * @returns {import("child_process").ChildProcess}
 */
function spawnQuickTunnel(port, { onUrl, onExit }) {
  const bin = findCloudflaredBinary();
  const child = bin
    ? spawn(bin, ["tunnel", "--url", `http://127.0.0.1:${port}`], { windowsHide: true })
    : spawn(process.platform === "win32" ? "npx.cmd" : "npx", ["-y", "untun", "tunnel", "--port", String(port)], {
        env: { ...process.env, UNTUN_ACCEPT_CLOUDFLARE_NOTICE: "1" },
        windowsHide: true,
        shell: process.platform === "win32",
      });
  /** @type {string[]} */
  const logs = [];
  let found = false;
  const onData = (/** @type {Buffer} */ data) => {
    const text = data.toString();
    for (const line of text.split(/\r?\n/)) {
      if (!line.trim()) continue;
      logs.push(line.trim());
      if (logs.length > 20) logs.shift();
    }
    const match = text.match(URL_RE);
    if (match && !found) {
      found = true;
      onUrl(match[0]);
    }
  };
  child.stdout?.on("data", onData);
  child.stderr?.on("data", onData);
  child.on("error", (err) => { logs.push(err.message); onExit(null, logs); });
  child.on("close", (code) => onExit(code, logs));
  return child;
}

module.exports = { findCloudflaredBinary, spawnQuickTunnel, URL_RE };
