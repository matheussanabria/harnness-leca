// @ts-check
"use strict";
// View-only share links for prototypes. A link is an unguessable token that maps to one prototype of one project;
// the public route `/s/<token>/` serves it read-only and bypasses the remote PIN, so nothing else of the harness
// becomes reachable through it. Tokens live in a local, git-ignored file and expire.
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { ROOT } = require("../../../tools/lib/root");

const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;
const SAFE_ID = /^[a-z0-9][a-z0-9_-]{0,63}$/i;
const MAX_ACTIVE = 50;
/** Allowed lifetimes in hours; the default keeps a forgotten link from living long. */
const TTL_HOURS = [1, 24, 168];
const DEFAULT_TTL_HOURS = 24;

/** @typedef {{ id: string, token: string, slug: string, protoId: string, createdAt: string, expiresAt: string, revokedAt?: string }} ShareLink */

const storeFile = () => path.join(process.env.HARNESS_SHARES_FILE || path.join(ROOT, "global", "prototype-shares.json"));

/** @returns {ShareLink[]} */
function readAll() {
  try {
    const data = JSON.parse(fs.readFileSync(storeFile(), "utf8"));
    return Array.isArray(data.links) ? data.links : [];
  } catch {
    return [];
  }
}

/** @param {ShareLink[]} links */
function writeAll(links) {
  const file = storeFile();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify({ links }, null, 2)}\n`, { encoding: "utf8", mode: 0o600 });
  fs.renameSync(tmp, file);
}

/** @param {ShareLink} link @param {number} [now] */
const isActive = (link, now = Date.now()) => !link.revokedAt && Date.parse(link.expiresAt) > now;

/** Drops links that expired or were revoked more than a day ago, so the file does not grow forever. */
function prune(links, now = Date.now()) {
  return links.filter((l) => isActive(l, now) || Date.parse(l.revokedAt || l.expiresAt) > now - 86400000);
}

/**
 * @param {{ slug: string, protoId: string, ttlHours?: number }} input
 * @returns {ShareLink}
 */
function createShare({ slug, protoId, ttlHours }) {
  if (!SAFE_ID.test(String(slug || "")) || !SAFE_ID.test(String(protoId || ""))) throw new Error("Identificador inválido.");
  const hours = TTL_HOURS.includes(Number(ttlHours)) ? Number(ttlHours) : DEFAULT_TTL_HOURS;
  const now = Date.now();
  const links = prune(readAll(), now);
  if (links.filter((l) => isActive(l, now)).length >= MAX_ACTIVE) throw new Error("Limite de links ativos atingido; revogue algum.");
  /** @type {ShareLink} */
  const link = {
    id: crypto.randomBytes(6).toString("hex"),
    token: crypto.randomBytes(32).toString("base64url"),
    slug,
    protoId,
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + hours * 3600000).toISOString(),
  };
  writeAll([...links, link]);
  return link;
}

/** Active links of one prototype, newest first. @param {string} slug @param {string} protoId */
function listShares(slug, protoId) {
  return readAll()
    .filter((l) => l.slug === slug && l.protoId === protoId && isActive(l))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** @param {string} slug @param {string} protoId @param {string} id @returns {boolean} */
function revokeShare(slug, protoId, id) {
  const links = readAll();
  const hit = links.find((l) => l.id === id && l.slug === slug && l.protoId === protoId && isActive(l));
  if (!hit) return false;
  hit.revokedAt = new Date().toISOString();
  writeAll(links);
  return true;
}

/**
 * Resolves a token from the URL. Compares every stored token in constant time so a miss leaks nothing.
 * @param {string} token @returns {ShareLink | null}
 */
function resolveShare(token) {
  if (!TOKEN_RE.test(String(token || ""))) return null;
  const probe = Buffer.from(token);
  let found = null;
  for (const link of readAll()) {
    const stored = Buffer.from(link.token);
    if (stored.length === probe.length && crypto.timingSafeEqual(stored, probe) && isActive(link)) found = link;
  }
  return found;
}

module.exports = { createShare, listShares, revokeShare, resolveShare, TTL_HOURS, DEFAULT_TTL_HOURS, TOKEN_RE };
