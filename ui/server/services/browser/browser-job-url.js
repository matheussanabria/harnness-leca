// @ts-check
"use strict";
/**
 * URL and domain rules of browser-job@1 (EP-31.01, ADR-022 decision 7). Pure, no I/O.
 * Every URL a job opens must match the job's own domain allow list; plain http is accepted only on the local machine.
 */

/** @typedef {import("./browser-job-schema").Issue} Issue */

const LOCAL_HOSTS = ["localhost", "127.0.0.1", "[::1]"];
// "example.com", "portal.sefaz.rs.gov.br" or "*.gov.br". A wildcard covers subdomains only, never the bare domain,
// and needs at least two labels after it so "*.com" is refused.
const DOMAIN_RE = /^(\*\.)?([a-z0-9-]{1,63}\.)*[a-z0-9-]{1,63}$/;
const MAX_URL_LENGTH = 2048;

/** @param {string} pattern */
function isValidDomainPattern(pattern) {
  if (typeof pattern !== "string" || pattern.length > 253 || !DOMAIN_RE.test(pattern)) return false;
  if (pattern.startsWith("*.")) return pattern.slice(2).split(".").length >= 2;
  return true;
}

/**
 * @param {string} host lowercase hostname
 * @param {string[]} allow domain patterns
 */
function hostAllowed(host, allow) {
  return allow.some((pattern) => {
    if (pattern.startsWith("*.")) return host.endsWith(pattern.slice(1)) && host.length > pattern.length - 1;
    return host === pattern;
  });
}

/**
 * Checks one URL against the allow list and pushes issues at `at`.
 * @param {Issue[]} errors @param {unknown} value @param {string} at @param {string[]} allow
 * @returns {boolean}
 */
function checkUrl(errors, value, at, allow) {
  /** @param {string} code @param {string} message */
  const bad = (code, message) => { errors.push({ path: at, code, message }); return false; };
  if (typeof value !== "string" || !value || value.length > MAX_URL_LENGTH) return bad("invalid_url", `url must be a string of 1 to ${MAX_URL_LENGTH} characters`);
  let url;
  try { url = new URL(value); } catch { return bad("invalid_url", "url could not be parsed"); }
  if (url.username || url.password) return bad("invalid_url", "url must not carry credentials");
  const host = url.hostname.toLowerCase();
  const local = LOCAL_HOSTS.includes(host);
  if (url.protocol === "http:" && !local) return bad("insecure_url", "http is accepted only on localhost; use https");
  if (url.protocol !== "https:" && url.protocol !== "http:") return bad("invalid_url", "url must use https (or http on localhost)");
  if (!hostAllowed(host, allow)) return bad("domain_not_allowed", `host "${host}" is not in allowDomains`);
  return true;
}

module.exports = { checkUrl, hostAllowed, isValidDomainPattern, LOCAL_HOSTS };
