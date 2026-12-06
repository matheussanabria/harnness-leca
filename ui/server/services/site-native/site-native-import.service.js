// @ts-check
"use strict";
// Static site to native import: converts a static site folder (index.html + css + js + images) into a native Atelier
// prototype. The folder is never touched; the result is design/prototypes/<targetId>/ (same layout as the DC importer).
const fs = require("fs");
const path = require("path");
const { captureSite } = require("./site-native-capture.service");
const { buildNativePrototype } = require("../dc-native/dc-native-build.service");
const { SAFE_ID } = require("../dc-native/dc-native-import.service");
const { keepSite } = require("./site-runtime.service");

/**
 * @param {{ projectDir: string, siteDir: string, targetId: string, title?: string, force?: boolean, keepSite?: boolean }} input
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
  // Run mode: the site itself stays next to the native prototype, so the Atelier can run it live.
  if (input.keepSite !== false) keepSite(input.siteDir, targetDir);
  const notCarried = "The editable screens are static snapshots; use Executar in the Atelier to run the site with its scripts.";
  return { targetDir, files: Object.keys(files), report: { ...report, warnings: [...report.warnings, notCarried], errors, discovered } };
}

module.exports = { importSiteAsNative };
