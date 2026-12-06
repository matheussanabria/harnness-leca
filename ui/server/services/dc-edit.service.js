// @ts-check
// Direct editing and traceability of DC prototypes: every change lands in dc/template.html (the inspection
// copy), never in the imported .dc.html.
const crypto = require("crypto");
const { locate, scanElements } = require("./dc-source.service");
const { applyStyleOp, readRule } = require("./prototype-style.service");

const TEMPLATE = "dc/template.html";
const CSS = "styles/proto.css";
const MARK = "dcedit";

const read = (deps, file) => (deps.fs.existsSync(file) ? deps.fs.readFileSync(file, "utf8") : "");

function writeAtomic(deps, file, content) {
  const tmp = `${file}.tmp-${Date.now()}`;
  deps.fs.mkdirSync(deps.path.dirname(file), { recursive: true });
  deps.fs.writeFileSync(tmp, content, "utf8");
  deps.fs.renameSync(tmp, file);
}

/** Refuses operations that would silently destroy a {{ binding }} or child markup. */
function guardOp(openTag, inner, op) {
  const attr = (name) => new RegExp(`\\s${name}\\s*=\\s*"([^"]*)"`, "i").exec(openTag)?.[1] || "";
  if (op.type === "setText" && /<|\{\{/.test(inner)) {
    throw new Error("Este elemento contém outros elementos ou dados dinâmicos. Selecione o texto interno ou peça a alteração no chat.");
  }
  if (op.type === "setClasses" && attr("class").includes("{{")) throw new Error("As classes deste elemento são dinâmicas. Peça a alteração no chat.");
  const props = op.type === "setStyles" ? Object.keys(op.styles || {}) : op.type === "setToken" ? [op.property] : [];
  for (const decl of attr("style").split(";")) {
    const [name, ...value] = decl.split(":");
    if (props.includes(name.trim()) && value.join(":").includes("{{")) {
      throw new Error(`'${name.trim()}' é calculado pela lógica do protótipo. Peça a alteração no chat.`);
    }
  }
}

/**
 * Applies one edit-panel operation to the template.
 * @returns {{ template: string, css: string, cls?: string, rule?: string }}
 */
function applyDcOp(template, css, pid, op) {
  const { mutateHtmlByPid } = require("./prototype-editor.service");
  if (!op || !["setText", "setClasses", "setAttr", "setToken", "setStyles"].includes(op.type)) {
    throw new Error("Esta operação ainda não é suportada em protótipos importados (.dc.html). Peça a alteração no chat.");
  }
  const el = locate(template, pid);
  const openTag = template.slice(el.start, el.openEnd);
  const rest = template.slice(el.openEnd, el.end);
  guardOp(openTag, el.isVoid ? "" : rest.slice(0, rest.lastIndexOf("</")), op);
  const at = 1 + el.tag.length;
  const fragment = `${openTag.slice(0, at)} data-pid="${MARK}"${openTag.slice(at)}${rest}`;
  const splice = (next) => template.slice(0, el.start) + next.replace(` data-pid="${MARK}"`, "") + template.slice(el.end);

  if (op.type !== "setStyles") return { template: splice(mutateHtmlByPid(fragment, MARK, op)), css };

  // The class must survive renumbering, so it is random and reused, not derived from the element position.
  const token = /\bpx-(dcx[0-9a-f]+)\b/.exec(openTag)?.[1] || `dcx${crypto.randomBytes(4).toString("hex")}`;
  const tokenFragment = fragment.replace(`data-pid="${MARK}"`, `data-pid="${token}"`);
  const styled = applyStyleOp(tokenFragment, css, token, op.styles);
  const next = styled.html.replace(`data-pid="${token}"`, `data-pid="${MARK}"`);
  return { template: splice(next), css: styled.css, cls: styled.cls, rule: styled.rule };
}

/** preview (write: false) or apply (write: true), with the same fingerprint contract as modular screens. */
/** @param {{ write: boolean, expectedFingerprint?: string }} opts */
function editDcPrototype(protoDir, pid, op, opts, deps) {
  const { write, expectedFingerprint } = opts;
  const { calculateFingerprint, makeUnifiedDiff } = require("./prototype-editor.service");
  const file = deps.path.join(protoDir, TEMPLATE);
  const cssFile = deps.path.join(protoDir, CSS);
  const current = read(deps, file);
  const fingerprint = calculateFingerprint(current);
  if (write && expectedFingerprint && expectedFingerprint !== fingerprint) {
    return { ok: false, conflict: true, error: "Conflito de concorrência: o arquivo foi alterado por outro processo (HTTP 409)." };
  }
  const currentCss = read(deps, cssFile);
  const next = applyDcOp(current, currentCss, pid, op);
  if (!write) return { ok: true, fingerprint, diff: makeUnifiedDiff(TEMPLATE, current, next.template), mutatedContent: next.template };
  writeAtomic(deps, file, next.template);
  if (next.css !== currentCss) writeAtomic(deps, cssFile, next.css);
  return { ok: true, newFingerprint: calculateFingerprint(next.template), ...(next.cls ? { cls: next.cls, rule: next.rule } : {}) };
}

/** Same shape as the modular traceability, so the element panel needs no DC branch. */
function resolveDcTraceability({ protoDir, protoId, proto, screenId, pid }, deps) {
  const template = read(deps, deps.path.join(protoDir, TEMPLATE));
  const el = locate(template, pid);
  const outer = template.slice(el.start, el.end);
  const openTag = template.slice(el.start, el.openEnd);
  const props = {};
  for (const m of openTag.slice(1 + el.tag.length).matchAll(/([\w:-]+)(?:="([^"]*)")?/g)) props[m[1]] = m[2] ?? "";
  const token = /\bpx-(dcx[0-9a-f]+)\b/.exec(openTag)?.[0];
  const decls = token ? Object.entries(readRule(read(deps, deps.path.join(protoDir, CSS)), token)).map(([k, v]) => `  ${k}: ${v};`) : [];
  const line = template.slice(0, el.start).split("\n").length;
  return {
    protoId,
    screenId: screenId || proto.activeScreen || "",
    nodeId: pid,
    node: { id: pid, componentId: el.tag, label: el.tag, props, bindings: {}, events: {}, childrenCount: scanElements(outer).length - 1 },
    component: { id: el.tag, name: el.tag, source: "none", stage: "", isRegistered: false, registryMeta: null, manifest: null },
    outerHtml: outer,
    line,
    sources: {},
    codeSource: { react18: null, angular18: null },
    files: { screen: TEMPLATE, style: CSS, manifest: null, registry: "design/ds/registry.json", components: [] },
    code: { vanilla: decls.length ? `${outer}\n\n.${token} {\n${decls.join("\n")}\n}` : outer },
  };
}

module.exports = { applyDcOp, editDcPrototype, resolveDcTraceability, writeAtomic, TEMPLATE };
