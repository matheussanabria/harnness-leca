// @ts-check
"use strict";
// Static site to native import: converts a static site folder (index.html + css + js + images) into a native Atelier
// prototype. The folder is never touched; the result is design/prototypes/<targetId>/ (same layout as the DC importer).
const fs = require("fs");
const path = require("path");
const { captureSite } = require("./site-native-capture.service");
const { buildNativePrototype } = require("../dc-native/dc-native-build.service");
const { SAFE_ID } = require("../dc-native/dc-native-import.service");

/**
 * @param {{ projectDir: string, siteDir: string, targetId: string, title?: string, force?: boolean }} input
 * @param {{ capture?: Function }} [deps]
 */
async function importSiteAsNative(input, deps = {}) {
  const targetDir = path.join(input.projectDir, "design", "prototypes", input.targetId);
  if (!SAFE_ID.test(input.targetId)) throw new Error(`Invalid target id '${input.targetId}' (use a-z, 0-9 and hyphen).`);
  if (!fs.existsSync(path.join(input.siteDir, "index.html"))) throw new Error("The folder has no index.html at its root.");
  if (fs.existsSync(targetDir) && !input.force) throw new Error(`Target '${input.targetId}' already exists. Use force to overwrite its generated files.`);

  const capture = deps.capture || captureSite;
  const { screens, errors, discovered } = await capture({ siteDir: input.siteDir });
  if (!screens.length) throw new Error(`No screen could be converted: ${errors.join("; ")}`);

  const { files, report } = buildNativePrototype({ sourceId: path.basename(input.siteDir), targetId: input.targetId, title: input.title || input.targetId, screens });
  files["proto.json"] = files["proto.json"].replace('"engine": "dc-native-import"', '"engine": "site-native-import"');
  for (const [rel, content] of Object.entries(files)) {
    const abs = path.join(targetDir, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, content, "utf8");
  }
  const notCarried = "Scripts were not carried: the screens are static snapshots, buttons and forms do not run.";
  return { targetDir, files: Object.keys(files), report: { ...report, warnings: [...report.warnings, notCarried], errors, discovered } };
}

module.exports = { importSiteAsNative };
