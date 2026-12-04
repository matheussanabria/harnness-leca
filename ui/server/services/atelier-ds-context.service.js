// @ts-check
"use strict";
// EP-15.06: effective Design System of an Atelier prototype. A project without its own DS uses the global
// "codificadores" one and changes only the brand tokens. Guide text for the agent and the activation rule live here.
const fs = require("fs");
const path = require("path");
const { resolveProjectDesignProfile } = require("./design-profile-resolver.service");

/** Kit whose markup and CSS go into the guide, so every engine copies real patterns instead of guessing. */
const GUIDE_KIT = ["form", "button", "textfield", "select", "textarea", "badge", "alert"];

/** @param {string} projectDir */
function globalDsDir(projectDir) {
  return path.resolve(projectDir, "..", "..", "global", "design", "ds");
}

/** @param {string} file */
function readText(file) {
  try { return fs.readFileSync(file, "utf8"); } catch { return ""; }
}

/**
 * Global DS assets, used by the preview when the project has no files of its own.
 * @param {string} projectDir
 * @returns {{ tokensCss: string, componentsCss: string }}
 */
function loadGlobalDsAssets(projectDir) {
  const dir = globalDsDir(projectDir);
  return { tokensCss: readText(path.join(dir, "tokens.css")), componentsCss: readText(path.join(dir, "components.css")) };
}

/**
 * The guard is on for new prototypes (flag set at the first screen write) and off when the profile opts out.
 * @param {string} projectDir
 * @param {any} protoManifest proto.json content (or null)
 */
function isDsGuardActive(projectDir, protoManifest) {
  if (protoManifest?.metadata?.dsComponents !== true) return false;
  try {
    return resolveProjectDesignProfile(projectDir).atelier?.dsGuard !== false;
  } catch {
    return true;
  }
}

const IDENTITY_RULE = `Identidade da marca: o Design System dos Codificadores e a base de todo projeto sem DS proprio. Para dar a identidade do produto, redefina SOMENTE tokens de marca (--primary-*, --highlight-*) num bloco :root{} enviado por atelier_patch_styles; nao crie componentes paralelos nem cores fora dos tokens.`;

/**
 * Guide block injected in every agent run (all engines), even when the prototype is still empty.
 * @param {string} projectDir
 * @returns {string} empty when no DS is available
 */
function buildDsGuide(projectDir) {
  const projectIndex = readText(path.join(projectDir, "design", "ds", "ds-index.md"));
  const dir = projectIndex ? path.join(projectDir, "design", "ds") : globalDsDir(projectDir);
  const index = projectIndex || readText(path.join(dir, "ds-index.md"));
  if (!index.trim()) return "";
  const kit = GUIDE_KIT.map((id) => {
    const html = readText(path.join(dir, "components", id, `${id}.html`)).trim();
    return html ? `### ${id}\n${html}` : "";
  }).filter(Boolean);
  return [
    "## Design System (OBRIGATORIO)",
    "O preview ja carrega os tokens e o CSS dos componentes abaixo. Nao os redefina. Use estas classes e este markup; controles de formulario (input, select, textarea) vao dentro de <label class=\"field\"> e botoes usam class=\"btn btn--primary\" ou \"btn btn--secondary\". Cores, fontes e espacos vem so de var(--token): a gravacao e recusada com cor ou fonte fixa.",
    IDENTITY_RULE,
    index.trim(),
    kit.length ? `Markup do kit (copie, trocando so textos, nomes e itens):\n\n${kit.join("\n\n")}` : "",
  ].filter(Boolean).join("\n\n");
}

module.exports = { buildDsGuide, isDsGuardActive, loadGlobalDsAssets, IDENTITY_RULE };
