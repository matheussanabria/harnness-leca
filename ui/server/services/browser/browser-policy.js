// @ts-check
"use strict";
/**
 * Operator policy of the browser runtime (EP-31.06 RF1 to RF3), applied on top of each job's own allow list, which the
 * requesting agent writes itself. Optional file global/browser-policy.json (HARNESS_BROWSER_POLICY_FILE overrides):
 *   { "allowPrivate": ["intranet.local", "192.168.0.10", "10.1.0.0/16"],
 *     "blockedDomains": ["*.example.org"], "blockedLocalPorts": [5432] }
 * Without the file the defaults apply: the Harness's own ports and private addresses are refused, loopback is allowed.
 * An unreadable file refuses everything (fail closed).
 */
const dns = require("dns");
const fs = require("fs");
const net = require("net");
const os = require("os");
const path = require("path");
const { ROOT } = require("../../../../tools/lib/root");
const { hostAllowed, isValidDomainPattern } = require("./browser-job-url");

// Web server, engine host, 9Router and the OpenCode server started by tools/lib/engine-autostart.js.
const HARNESS_PORTS = [4321, 4322, 20128, 63186];
const KEYS = ["allowPrivate", "blockedDomains", "blockedLocalPorts"];

const PRIVATE = new net.BlockList();
for (const [ip, bits] of /** @type {[string, number][]} */ ([["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 3]])) PRIVATE.addSubnet(ip, bits, "ipv4");
for (const [ip, bits] of /** @type {[string, number][]} */ ([["::", 128], ["64:ff9b::", 96], ["2002::", 16], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8]])) PRIVATE.addSubnet(ip, bits, "ipv6");

/** Lowercase host without brackets or trailing dot; an IPv4-mapped IPv6 address becomes plain IPv4. @param {string} host */
function normalizeHost(host) {
  const h = String(host).toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
  const dotted = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(h);
  if (dotted) return dotted[1];
  const hex = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(h);
  if (!hex) return h;
  const [a, b] = [parseInt(hex[1], 16), parseInt(hex[2], 16)];
  return `${a >> 8}.${a & 255}.${b >> 8}.${b & 255}`;
}

/** @param {string} ip */
const isLoopback = (ip) => ip === "::1" || (net.isIPv4(ip) && ip.startsWith("127."));
/** @param {string} ip */
const isUnspecified = (ip) => ip === "0.0.0.0" || ip === "::";
const ownAddresses = () => Object.values(os.networkInterfaces()).flatMap((list) => (list || []).map((i) => normalizeHost(i.address.split("%")[0])));

/** @param {string} entry @param {string} host @param {string} ip */
function privateEntryMatches(entry, host, ip) {
  const [base, bits] = entry.split("/");
  if (bits === undefined) return normalizeHost(base) === host || normalizeHost(base) === ip;
  const family = net.isIPv4(base) ? "ipv4" : "ipv6";
  if (!net.isIP(ip) || (net.isIPv4(ip) ? "ipv4" : "ipv6") !== family) return false;
  const list = new net.BlockList();
  list.addSubnet(base, Number(bits), family);
  return list.check(ip, family);
}

/** @param {unknown} data @returns {{ allowPrivate: string[], blockedDomains: string[], blockedLocalPorts: number[] }} */
function parsePolicy(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("policy must be an object");
  const raw = /** @type {Record<string, any>} */ (data);
  const unknown = Object.keys(raw).filter((k) => !KEYS.includes(k));
  if (unknown.length) throw new Error(`unknown policy keys: ${unknown.join(", ")}`);
  const list = (/** @type {string} */ key, /** @type {(v: any) => boolean} */ ok) => {
    const value = raw[key] ?? [];
    if (!Array.isArray(value) || !value.every(ok)) throw new Error(`policy "${key}" is not valid`);
    return value;
  };
  const privateOk = (/** @type {any} */ v) => {
    if (typeof v !== "string" || !v) return false;
    const [base, bits] = v.split("/");
    if (bits === undefined) return true;
    return net.isIP(base) !== 0 && /^\d{1,3}$/.test(bits) && Number(bits) <= (net.isIPv4(base) ? 32 : 128);
  };
  return {
    allowPrivate: list("allowPrivate", privateOk),
    blockedDomains: list("blockedDomains", (v) => isValidDomainPattern(v)),
    blockedLocalPorts: list("blockedLocalPorts", (v) => Number.isInteger(v) && v > 0 && v < 65536),
  };
}

/** @typedef {{ ok: true, addresses: string[] } | { ok: false, code: "policy_blocked" | "policy_unavailable" | "unresolved", message: string }} Verdict */

/**
 * @param {{ file?: string, env?: NodeJS.ProcessEnv, lookup?: (host: string) => Promise<string[]> }} [options]
 *   lookup is replaced in tests
 */
function createPolicy(options = {}) {
  const env = options.env || process.env;
  const file = options.file || env.HARNESS_BROWSER_POLICY_FILE || path.join(ROOT, "global", "browser-policy.json");
  const lookup = options.lookup || (async (host) => (await dns.promises.lookup(host, { all: true })).map((a) => a.address));
  const ports = new Set([...HARNESS_PORTS, Number(env.PORT), Number(env.HARNESS_ENGINE_HOST_PORT)].filter(Boolean));

  function load() {
    let text;
    try {
      text = fs.readFileSync(file, "utf8");
    } catch (error) {
      if (/** @type {any} */ (error).code === "ENOENT") return parsePolicy({});
      throw error;
    }
    return parsePolicy(JSON.parse(text.replace(/^﻿/, "")));
  }

  /**
   * Decides whether the browser may open a connection to host:port. The addresses returned are the ones that were
   * checked, so the caller connects to them and a second DNS answer cannot change the target.
   * @param {string} rawHost @param {number} port @returns {Promise<Verdict>}
   */
  async function check(rawHost, port) {
    let rules;
    try { rules = load(); } catch (error) {
      return { ok: false, code: "policy_unavailable", message: `browser policy could not be read: ${String(/** @type {any} */ (error).message).split("\n")[0]}` };
    }
    const host = normalizeHost(rawHost);
    /** @param {string} message @returns {Verdict} */
    const blocked = (message) => ({ ok: false, code: "policy_blocked", message });
    if (hostAllowed(host, rules.blockedDomains)) return blocked(`"${host}" is blocked by the operator policy`);
    const localName = host === "localhost" || host.endsWith(".localhost");
    let addresses;
    try {
      addresses = net.isIP(host) ? [host] : (await lookup(host)).map(normalizeHost);
    } catch {
      return { ok: false, code: "unresolved", message: `"${host}" could not be resolved` };
    }
    if (!addresses.length) return { ok: false, code: "unresolved", message: `"${host}" could not be resolved` };
    const own = ownAddresses();
    for (const ip of addresses) {
      const self = isLoopback(ip) || isUnspecified(ip) || own.includes(ip);
      if (self && (ports.has(port) || rules.blockedLocalPorts.includes(port))) return blocked(`port ${port} of this machine is not open to the browser`);
      // Loopback is open when asked for by a local name or address; a public name that points to it is not.
      if (isLoopback(ip) && (localName || isLoopback(host))) continue;
      const isPrivate = isLoopback(ip) || own.includes(ip) || PRIVATE.check(ip, net.isIPv4(ip) ? "ipv4" : "ipv6");
      if (isPrivate && !rules.allowPrivate.some((entry) => privateEntryMatches(entry, host, ip))) {
        return blocked(`"${host}" points to a private address; the operator can list it in allowPrivate`);
      }
    }
    return { ok: true, addresses };
  }

  /** @param {string} url http or https URL @returns {Promise<Verdict>} */
  function checkUrl(url) {
    const u = new URL(url);
    return check(u.hostname, Number(u.port) || (u.protocol === "https:" ? 443 : 80));
  }

  /**
   * Refusals for the URLs a job declares, in the browser-job@1 error shape. A name that does not resolve now is left
   * for the guard and the proxy, which refuse it when the browser opens it.
   * @param {{ startUrl: string, steps?: { op: string, url?: string }[] }} job
   */
  async function checkJob(job) {
    const targets = [{ path: "startUrl", url: job.startUrl }];
    (job.steps || []).forEach((s, i) => { if (s.op === "goto" && s.url) targets.push({ path: `steps[${i}].url`, url: s.url }); });
    const errors = [];
    for (const t of targets) {
      const v = await checkUrl(t.url);
      if (!v.ok && v.code !== "unresolved") errors.push({ path: t.path, code: v.code, message: v.message });
    }
    return errors;
  }

  return { check, checkUrl, checkJob };
}

module.exports = { createPolicy, parsePolicy, normalizeHost, HARNESS_PORTS };
