// @ts-check
"use strict";
// atelier_patch_screen: changes part of a screen on disk (replace an exact excerpt, or append at the end) so the agent
// never has to resend a whole screen, and the truncation guard that refuses a whole-screen rewrite that would drop
// content the agent could not see.
const { sanitizeHtmlFragment, injectDataPidAttributes } = require("./prototype-sanitizer.service");
const { validateScreenHtml } = require("./atelier-screen-guards.service");
const { dsGuardScreen } = require("./atelier-ds-guard.service");

/** Largest screen the agent context carries whole (the focused screen); beyond it the context cuts the file. */
const MAX_FOCUSED_SCREEN_CHARS = 60000;
/** A rewrite of a screen past the context limit that comes back shorter than this share of the file lost content. */
const SHRINK_LIMIT = 0.9;

const PATCH_TOOL_DEFINITION = {
  name: "atelier_patch_screen",
  description:
    "Altera parte de uma tela que já existe, sem reenviá-la inteira: troca um trecho exato (find/replace) ou acrescenta conteúdo ao fim (append, ex.: um <script>). " +
    "Prefira esta ferramenta a atelier_write_screen para qualquer mudança pontual; é a única opção segura quando a tela passa de 60.000 caracteres.",
  parameters: {
    type: "object",
    properties: {
      screenId: { type: "string", description: "ID de uma tela existente" },
      edits: {
        type: "array",
        description: "Trocas aplicadas em ordem; cada find deve aparecer UMA vez na tela (use trecho com contexto suficiente para ser único)",
        items: { type: "object", properties: { find: { type: "string" }, replace: { type: "string" } }, required: ["find", "replace"] },
      },
      append: { type: "string", description: "HTML acrescentado ao fim da tela (ex.: <script>...</script>)" },
    },
    required: ["screenId"],
  },
};

/** @param {string} text @param {string} part @returns {number} */
function occurrences(text, part) {
  let n = 0;
  for (let i = text.indexOf(part); i >= 0; i = text.indexOf(part, i + part.length)) n += 1;
  return n;
}

/**
 * @param {string} html current screen
 * @param {{ edits?: { find: string, replace: string }[], append?: string }} patch
 * @returns {{ ok: true, html: string, added: string } | { ok: false, error: string }}
 */
function applyScreenPatch(html, patch) {
  const edits = Array.isArray(patch.edits) ? patch.edits : [];
  const append = typeof patch.append === "string" ? patch.append : "";
  if (!edits.length && !append.trim()) return { ok: false, error: "Informe edits (find/replace) ou append; nada a alterar." };
  let out = html;
  let added = "";
  for (const [i, e] of edits.entries()) {
    if (typeof e?.find !== "string" || !e.find.length || typeof e.replace !== "string") return { ok: false, error: `Edição ${i + 1} inválida: find e replace devem ser texto, e find não pode ser vazio.` };
    const n = occurrences(out, e.find);
    if (n !== 1) return { ok: false, error: `Edição ${i + 1}: o trecho find aparece ${n} vez(es) na tela, deveria aparecer 1. ${n ? "Inclua mais contexto ao redor para torná-lo único." : "Copie o trecho exatamente como está no arquivo (espaços e quebras de linha incluídos)."} Nada foi gravado.` };
    out = out.replace(e.find, () => e.replace);
    added += e.replace;
  }
  if (append.trim()) { out = `${out.replace(/\s+$/, "")}\n${append}\n`; added += append; }
  return { ok: true, html: out, added };
}

/**
 * Refuses a whole-screen rewrite that is much shorter than a screen the agent could not have read in full.
 * @param {string} existing screen on disk (empty when new)
 * @param {string} incoming HTML the agent wants to write
 * @returns {string|null}
 */
function truncationGuard(existing, incoming) {
  if (existing.length <= MAX_FOCUSED_SCREEN_CHARS || incoming.length >= existing.length * SHRINK_LIMIT) return null;
  return `A tela em disco tem ${existing.length} caracteres e o contexto só mostra os primeiros ${MAX_FOCUSED_SCREEN_CHARS}; o HTML enviado tem ${incoming.length}. ` +
    "Regravar a tela inteira apagaria o que você não viu, então nada foi gravado. Use atelier_patch_screen: edits (find/replace de um trecho exato) ou append (acrescentar ao fim).";
}

/**
 * @param {{ screenId?: string, edits?: any[], append?: string }} args
 * @param {{ projectDir: string, protoDir: string }} where
 * @param {{ fs: typeof import("fs"), path: typeof import("path") }} deps
 * @returns {{ ok: boolean, result?: any, error?: string }}
 */
function executeScreenPatch(args, { projectDir, protoDir }, deps) {
  const screenId = args?.screenId;
  if (!screenId || typeof screenId !== "string" || !/^[a-zA-Z0-9_-]+$/.test(screenId)) return { ok: false, error: `screenId inválido: "${screenId}".` };
  const file = deps.path.join(protoDir, "screens", `${screenId}.html`);
  if (!deps.fs.existsSync(file)) return { ok: false, error: `A tela '${screenId}' não existe; use atelier_write_screen para criá-la.` };
  const before = deps.fs.readFileSync(file, "utf8");
  const patched = applyScreenPatch(before, args);
  if ("error" in patched) return { ok: false, error: patched.error };
  const problem = validateScreenHtml(patched.html);
  if (problem && problem !== validateScreenHtml(before)) return { ok: false, error: `${problem} Nada foi gravado.` };
  const dsError = dsGuardScreen(projectDir, protoDir, patched.added, deps);
  if (dsError) return { ok: false, error: dsError };
  const clean = injectDataPidAttributes(sanitizeHtmlFragment(patched.html));
  deps.fs.writeFileSync(file, clean, "utf8");
  return { ok: true, result: { message: `Tela '${screenId}' alterada (${(args.edits || []).length} troca(s)${args.append ? ", conteúdo acrescentado" : ""}).`, screen: `screens/${screenId}.html`, bytes: Buffer.byteLength(clean, "utf8") } };
}

module.exports = { PATCH_TOOL_DEFINITION, MAX_FOCUSED_SCREEN_CHARS, applyScreenPatch, truncationGuard, executeScreenPatch };
