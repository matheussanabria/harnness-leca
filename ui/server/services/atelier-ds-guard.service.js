// @ts-check
"use strict";
// EP-15.06: glue between the Atelier write tools and the Design System sensor. Reads proto.json, switches a new
// prototype (no screens yet) to the Design System, and runs the sensor only while the guard is active.
const fs = require("fs");
const path = require("path");
const { isDsGuardActive, buildDsGuide } = require("./atelier-ds-context.service");
const { checkScreenAgainstDs, checkStylesAgainstDs } = require("./atelier-ds-sensor.service");
const { checkLayout, layoutMessage } = require("./atelier-layout-sensor.service");

/** Prototypes already refused once by the layout sensor: the second completion goes through, so a model never loops. */
const refusedOnce = new Set();

/** @param {string} file @param {{ fs: typeof fs }} deps */
function readJson(file, deps) {
  try { return JSON.parse(deps.fs.readFileSync(file, "utf8")); } catch { return null; }
}

/** @param {string} protoDir @param {{ fs: typeof fs, path: typeof path }} deps */
function hasScreens(protoDir, deps) {
  try { return deps.fs.readdirSync(deps.path.join(protoDir, "screens")).some((f) => f.endsWith(".html")); } catch { return false; }
}

/**
 * @param {string} projectDir
 * @param {string} protoDir
 * @param {string} html
 * @param {{ fs: typeof fs, path: typeof path }} [deps]
 * @returns {string|null} message for the model, or null to write
 */
function dsGuardScreen(projectDir, protoDir, html, deps = { fs, path }) {
  const file = deps.path.join(protoDir, "proto.json");
  const manifest = readJson(file, deps);
  if (manifest && manifest.metadata?.dsComponents === undefined && !hasScreens(protoDir, deps)) {
    manifest.metadata = { ...(manifest.metadata || {}), dsComponents: true };
    try { deps.fs.writeFileSync(file, JSON.stringify(manifest, null, 2), "utf8"); } catch { /* guard stays off for this write */ }
  }
  return isDsGuardActive(projectDir, manifest) ? checkScreenAgainstDs(html) : null;
}

/** @returns {string|null} */
function dsGuardStyles(/** @type {string} */ projectDir, /** @type {string} */ protoDir, /** @type {string} */ css, deps = { fs, path }) {
  const manifest = readJson(deps.path.join(protoDir, "proto.json"), deps);
  return isDsGuardActive(projectDir, manifest) ? checkStylesAgainstDs(css) : null;
}

/**
 * Guide for the agent context: only for prototypes under the Design System (flag on, or new and still empty).
 * @returns {string}
 */
function dsGuideFor(/** @type {string} */ projectDir, /** @type {string} */ protoDir, deps = { fs, path }) {
  const manifest = readJson(deps.path.join(protoDir, "proto.json"), deps);
  const fresh = manifest?.metadata?.dsComponents === undefined && !hasScreens(protoDir, deps);
  const active = fresh ? isDsGuardActive(projectDir, { metadata: { dsComponents: true } }) : isDsGuardActive(projectDir, manifest);
  return active ? buildDsGuide(projectDir) : "";
}

/**
 * EP-15.07: runs on atelier_complete. Refuses once when the rendered layout overflows.
 * @param {string} projectDir
 * @param {string} protoDir
 * @param {string} protoId
 * @param {{ fs?: typeof fs, path?: typeof path, layoutCheck?: typeof checkLayout }} [deps]
 * @returns {Promise<string|null>}
 */
async function dsGuardComplete(projectDir, protoDir, protoId, deps = {}) {
  const d = { fs: deps.fs || fs, path: deps.path || path };
  const manifest = readJson(d.path.join(protoDir, "proto.json"), d);
  if (!isDsGuardActive(projectDir, manifest)) return null;
  const key = `${protoDir}`;
  if (refusedOnce.has(key)) { refusedOnce.delete(key); return null; }
  const findings = await (deps.layoutCheck || checkLayout)({ projectDir, protoDir, protoId }, d);
  if (!findings.length) return null;
  refusedOnce.add(key);
  return layoutMessage(findings);
}

module.exports = { dsGuardScreen, dsGuardStyles, dsGuideFor, dsGuardComplete };
