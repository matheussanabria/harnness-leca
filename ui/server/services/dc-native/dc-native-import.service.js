// @ts-check
"use strict";
// DC to native import: converts a prototype imported from a .dc.html into a native Atelier prototype
// (screens/*.html with data-pid, styles/proto.css with px-<pid> classes). The source prototype is never touched.
const fs = require("fs");
const path = require("path");
const { captureScreens } = require("./dc-native-capture.service");
const { buildNativePrototype } = require("./dc-native-build.service");

const SAFE_ID = /^[a-z0-9][a-z0-9-]{0,63}$/;

/** @param {string} protoDir */
function readJson(protoDir, rel) {
  return JSON.parse(fs.readFileSync(path.join(protoDir, rel), "utf8"));
}

/**
 * @param {{ projectDir: string, repoRoot: string, sourceId: string, targetId: string, title?: string, force?: boolean, dropSelectors?: string[] }} input
 * @param {{ capture?: Function }} [deps]
 */
async function importDcAsNative(input, deps = {}) {
  const base = path.join(input.projectDir, "design", "prototypes");
  const sourceDir = path.join(base, input.sourceId);
  const targetDir = path.join(base, input.targetId);
  if (!SAFE_ID.test(input.targetId)) throw new Error(`Invalid target id '${input.targetId}' (use a-z, 0-9 and hyphen).`);
  if (!fs.existsSync(path.join(sourceDir, "proto.json"))) throw new Error(`Source prototype '${input.sourceId}' not found.`);
  const proto = readJson(sourceDir, "proto.json");
  if (proto.metadata?.runtime !== "dc") throw new Error(`Prototype '${input.sourceId}' is not a DC prototype (metadata.runtime must be 'dc').`);
  if (fs.existsSync(targetDir) && !input.force) throw new Error(`Target '${input.targetId}' already exists. Use --force to overwrite its generated files.`);

  const manifest = readJson(sourceDir, "dc/manifest.json");
  const screenIds = (Array.isArray(manifest.screens) && manifest.screens.length ? manifest.screens : proto.screens.map((s) => s.dcScreen || s.id));
  const capture = deps.capture || captureScreens;
  const { screens, errors } = await capture({ projectDir: input.projectDir, repoRoot: input.repoRoot, protoId: input.sourceId, screenIds, dropSelectors: input.dropSelectors });
  if (!screens.length) throw new Error(`No screen could be converted: ${errors.join("; ")}`);

  const { files, report } = buildNativePrototype({
    sourceId: input.sourceId,
    targetId: input.targetId,
    title: input.title || proto.title,
    activeScreen: proto.activeScreen,
    screens,
  });
  for (const [rel, content] of Object.entries(files)) {
    const abs = path.join(targetDir, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, content, "utf8");
  }
  return { targetDir, files: Object.keys(files), report: { ...report, errors } };
}

module.exports = { importDcAsNative, SAFE_ID };
