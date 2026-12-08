// @ts-check
"use strict";
// Prototype shell consistency: every screen must carry the same header, side navigation and footer as the
// reference screen declared in proto.json (`metadata.shell.reference`). Opt-in per prototype, like the DS guard.
const fs = require("fs");
const path = require("path");

const BLOCKS = [
  { key: "header", label: "cabeçalho (ds-header)", open: /<header\b[^>]*\bclass="[^"]*\bds-header\b/, close: "</header>", required: true },
  { key: "sidenav", label: "menu lateral (dis-sidenav)", open: /<aside\b[^>]*\bclass="[^"]*\bdis-sidenav\b/, close: "</aside>", required: false },
  { key: "footer", label: "rodapé (ds-footer)", open: /<footer\b[^>]*\bclass="[^"]*\bds-footer\b/, close: "</footer>", required: true },
];

/** @param {string} html @param {{ open: RegExp, close: string }} block @returns {string|null} */
function cutBlock(html, block) {
  const i = html.search(block.open);
  if (i < 0) return null;
  const j = html.indexOf(block.close, i);
  return j < 0 ? null : html.slice(i, j + block.close.length);
}

/** Drops what legitimately differs between screens: ids, whitespace, current page, active item, inline image bytes. */
/** @param {string} block */
function normalize(block) {
  return block
    .replace(/\sdata-pid="[^"]*"/g, "")
    .replace(/\saria-current="page"/g, "")
    .replace(/\sdis-sidenav__item--active/g, "")
    .replace(/src="data:[^"]*"/g, 'src="data:"')
    .replace(/>\s+</g, "><")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * @param {string} html screen to check
 * @param {string} referenceHtml screen that defines the shell
 * @returns {{ block: string, problem: "ausente"|"diverge", label: string }[]}
 */
function compareShell(html, referenceHtml) {
  /** @type {{ block: string, problem: "ausente"|"diverge", label: string }[]} */
  const findings = [];
  for (const block of BLOCKS) {
    const ref = cutBlock(referenceHtml, block);
    if (!ref) continue;
    const own = cutBlock(html, block);
    if (!own) {
      if (block.required) findings.push({ block: block.key, problem: "ausente", label: block.label });
    } else if (normalize(own) !== normalize(ref)) {
      findings.push({ block: block.key, problem: "diverge", label: block.label });
    }
  }
  return findings;
}

/** @param {string} screenId @param {string} referenceId @param {{ block: string, problem: string, label: string }[]} findings */
function shellMessage(screenId, referenceId, findings) {
  const lines = findings.map((f) => `- ${f.label}: ${f.problem === "ausente" ? "não existe na tela" : "difere do da tela de referência"}`);
  return `A tela "${screenId}" não segue o shell do protótipo (referência: "${referenceId}"):\n${lines.join("\n")}\n` +
    `Copie o bloco indicado de screens/${referenceId}.html sem alterá-lo (só o item ativo do menu lateral pode mudar) e reenvie; o arquivo não foi gravado.`;
}

/** @param {string} file @param {{ fs: typeof fs }} deps */
function readJson(file, deps) {
  try { return JSON.parse(deps.fs.readFileSync(file, "utf8")); } catch { return null; }
}

/**
 * Guard for the write tool: null when fine or when the prototype has no shell rule.
 * @param {string} protoDir
 * @param {string} screenId
 * @param {string} html
 * @param {{ fs: typeof fs, path: typeof path }} [deps]
 * @returns {string|null}
 */
function shellGuardScreen(protoDir, screenId, html, deps = { fs, path }) {
  const reference = readJson(deps.path.join(protoDir, "proto.json"), deps)?.metadata?.shell?.reference;
  if (!reference || reference === screenId) return null;
  let refHtml;
  try { refHtml = deps.fs.readFileSync(deps.path.join(protoDir, "screens", `${reference}.html`), "utf8"); } catch { return null; }
  const findings = compareShell(html, refHtml);
  return findings.length ? shellMessage(screenId, reference, findings) : null;
}

/**
 * Audits every screen of a prototype folder (used by the CLI and the editor hook).
 * @param {string} protoDir
 * @param {{ fs: typeof fs, path: typeof path }} [deps]
 * @returns {{ reference: string|null, results: { screenId: string, findings: ReturnType<typeof compareShell> }[] }}
 */
function auditPrototype(protoDir, deps = { fs, path }) {
  const reference = readJson(deps.path.join(protoDir, "proto.json"), deps)?.metadata?.shell?.reference || null;
  if (!reference) return { reference: null, results: [] };
  let refHtml;
  try { refHtml = deps.fs.readFileSync(deps.path.join(protoDir, "screens", `${reference}.html`), "utf8"); } catch { return { reference, results: [] }; }
  const results = deps.fs.readdirSync(deps.path.join(protoDir, "screens")).filter((f) => f.endsWith(".html")).sort().map((f) => ({
    screenId: f.replace(/\.html$/, ""),
    findings: f === `${reference}.html` ? [] : compareShell(deps.fs.readFileSync(deps.path.join(protoDir, "screens", f), "utf8"), refHtml),
  }));
  return { reference, results };
}

module.exports = { compareShell, shellGuardScreen, shellMessage, auditPrototype, normalize };
