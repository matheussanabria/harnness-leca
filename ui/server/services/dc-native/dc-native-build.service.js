// @ts-check
"use strict";
// DC to native import, step 4 (pure): turns captured screens into the files of a native Atelier prototype.
const { attrSelectorRules, ruleBody, extractBigUris, resolveAssetMarkers, assetRoot } = require("./dc-native-css");

const ATTR_RULE = /(?:\[style\*=(?:"[^"]*"|'[^']*')\]\s*,?\s*)+\{[^}]*\}/g;

/** Same text twice in a row is common (every screen repeats the helmet): keep the first. */
function uniq(list) { return [...new Set(list.map((s) => s.trim()).filter(Boolean))]; }

/**
 * @param {{ sourceId: string, targetId: string, title?: string, now?: string, activeScreen?: string,
 *   screens: Array<{ id: string, html: string, rules: Array<{pid:string,style:string}>, warnings: string[], interactions: string[], headStyles: string[], headLinks: string[], pidCount: number, navCount: number, navByLabel?: number }> }} input
 * @returns {{ files: Record<string, string>, report: any }}
 */
function buildNativePrototype(input) {
  const now = input.now || new Date().toISOString();
  const assets = new Map();
  const allStyles = uniq(input.screens.flatMap((s) => s.headStyles));
  const helmetRules = attrSelectorRules(allStyles.join("\n"));
  const helmetCss = allStyles.map((css) => resolveAssetMarkers(extractBigUris(css.replace(ATTR_RULE, ""), assets))).join("\n\n");

  const elementRules = [];
  /** @type {Record<string, string>} */
  const files = {};
  const report = { screens: [], warnings: [], assets: 0 };
  for (const s of input.screens) {
    for (const r of s.rules) {
      const body = extractBigUris(ruleBody(r.style, helmetRules), assets);
      elementRules.push(`.px-${r.pid} { ${body} }`);
    }
    files[`screens/${s.id}.html`] = `${s.html}\n`;
    report.screens.push({ id: s.id, elements: s.pidCount, navigation: s.navCount, navigationByLabel: s.navByLabel || 0, notConverted: s.interactions.length, interactions: s.interactions.slice(0, 12) });
    for (const w of s.warnings) report.warnings.push(`${s.id}: ${w}`);
  }
  report.assets = assets.size;
  report.warnings = uniq(report.warnings);

  const css = [
    `/* Native prototype imported from ${input.sourceId} (dc-native). Element rules are px-<pid>; edit them in the Atelier. */`,
    helmetCss,
    "/* Element styles lifted from the DC inline styles */",
    resolveAssetMarkers(elementRules.join("\n")),
  ].filter(Boolean).join("\n\n");
  files["styles/proto.css"] = `${css}\n`;
  // Image variables live in head.html: the sandbox injects it, but it stays out of the agent's CSS context.
  const assetStyle = assets.size ? `<style id="dc-assets">\n${assetRoot(assets)}</style>` : "";
  files["head.html"] = `${[...uniq(input.screens.flatMap((s) => s.headLinks)), assetStyle].filter(Boolean).join("\n")}\n`;

  const ids = input.screens.map((s) => s.id);
  files["proto.json"] = `${JSON.stringify({
    schema: 1,
    id: input.targetId,
    title: input.title || input.targetId,
    version: 1,
    activeScreen: ids.includes(input.activeScreen || "") ? input.activeScreen : ids[0],
    screens: ids.map((id) => ({ id, title: id, file: `screens/${id}.html` })),
    components: [],
    metadata: { engine: "dc-native-import", importedFrom: input.sourceId, createdAt: now, updatedAt: now },
  }, null, 2)}\n`;
  files["MAPA.md"] = `# MAPA: ${input.title || input.targetId}\n\nNative prototype imported from \`${input.sourceId}\`. One screen per file in \`screens/\`, styles in \`styles/proto.css\`.\n\n## Not converted\n${report.screens.map((s) => `- ${s.id}: ${s.notConverted} interactive elements without navigation (static snapshot)`).join("\n")}\n`;
  return { files, report };
}

module.exports = { buildNativePrototype };
