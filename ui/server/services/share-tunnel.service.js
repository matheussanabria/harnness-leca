// @ts-check
"use strict";
// Public tunnel for share links, started from the Atelier instead of `npm run remote:tunnel`. It points a Cloudflare
// Quick Tunnel at this very server. That is safe without a PIN because the router only lets `/s/<token>` through for
// proxied traffic: everything else answers 403 (no --remote) or asks for the PIN (--remote).
const { spawnQuickTunnel } = require("../../../tools/lib/cloudflared");

const START_TIMEOUT_MS = 45000;

/** @type {{ state: "off" | "starting" | "on" | "error", url: string | null, error: string | null, child: import("child_process").ChildProcess | null, timer: NodeJS.Timeout | null }} */
const tunnel = { state: "off", url: null, error: null, child: null, timer: null };

const clearTimer = () => { if (tunnel.timer) clearTimeout(tunnel.timer); tunnel.timer = null; };

function status() {
  return { state: tunnel.state, url: tunnel.url, error: tunnel.error };
}

/** @param {number} port */
function startTunnel(port) {
  if (tunnel.state === "starting" || tunnel.state === "on") return status();
  Object.assign(tunnel, { state: "starting", url: null, error: null });
  tunnel.child = spawnQuickTunnel(port, {
    onUrl(url) {
      clearTimer();
      Object.assign(tunnel, { state: "on", url, error: null });
    },
    onExit(code, logs) {
      clearTimer();
      const wasOn = tunnel.state === "on";
      tunnel.child = null;
      tunnel.url = null;
      if (tunnel.state === "off") return; // stopped on purpose
      if (wasOn) { tunnel.state = "off"; return; }
      tunnel.state = "error";
      tunnel.error = `O túnel encerrou antes de conectar (código ${code}). ${logs.slice(-2).join(" ")}`.trim();
    },
  });
  tunnel.timer = setTimeout(() => {
    if (tunnel.state !== "starting") return;
    tunnel.state = "error";
    tunnel.error = "O túnel não conectou a tempo. Verifique a internet e tente de novo.";
    tunnel.child?.kill();
  }, START_TIMEOUT_MS);
  tunnel.timer.unref?.();
  return status();
}

function stopTunnel() {
  clearTimer();
  const child = tunnel.child;
  Object.assign(tunnel, { state: "off", url: null, error: null, child: null });
  if (child) child.kill();
  return status();
}

process.once("exit", () => { tunnel.child?.kill(); });

module.exports = { startTunnel, stopTunnel, tunnelStatus: status };
