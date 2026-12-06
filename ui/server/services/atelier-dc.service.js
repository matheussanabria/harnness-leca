// @ts-check
// Agent side of DC prototypes. Template and logic are too large to rewrite, so the agent searches the
// source and replaces exact snippets.
const vm = require("vm");
const { scanElements, locate } = require("./dc-source.service");
const { writeAtomic } = require("./dc-edit.service");
const History = require("./prototype-history.service");

const FILES = { template: "dc/template.html", logic: "dc/logic.js" };
const MAX_HITS = 8;
const MAX_ELEMENT_CHARS = 8000;

const DC_TOOL_DEFINITIONS = [
  {
    name: "atelier_dc_search",
    description: "Imported .dc.html prototypes only: finds text in dc/template.html or dc/logic.js and returns the surrounding lines.",
    parameters: { type: "object", properties: { file: { type: "string", enum: ["template", "logic"] }, query: { type: "string" } }, required: ["file", "query"] },
  },
  {
    name: "atelier_dc_replace",
    description: "Imported .dc.html prototypes only: replaces one exact, unique snippet in dc/template.html or dc/logic.js.",
    parameters: { type: "object", properties: { file: { type: "string", enum: ["template", "logic"] }, find: { type: "string" }, replace: { type: "string" } }, required: ["file", "find", "replace"] },
  },
];

const isDcTool = (/** @type {string} */ name) => DC_TOOL_DEFINITIONS.some((t) => t.name === name);

function searchSource(text, query) {
  const lines = text.split("\n");
  const hits = [];
  const needle = String(query).toLowerCase();
  for (let i = 0; i < lines.length && hits.length < MAX_HITS; i++) {
    if (!lines[i].toLowerCase().includes(needle)) continue;
    hits.push({ line: i + 1, excerpt: lines.slice(Math.max(0, i - 3), i + 4).join("\n").slice(0, 1500) });
  }
  return hits;
}

const unclosed = (/** @type {string} */ html) => scanElements(html).filter((e) => !e.closed).length;

function replaceSnippet(file, text, find, replace) {
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const normalize = (s) => String(s).replace(/\r?\n/g, eol);
  const needle = normalize(find);
  const count = needle ? text.split(needle).length - 1 : 0;
  if (count !== 1) throw new Error(count ? `O trecho aparece ${count} vezes; inclua mais contexto.` : "Trecho não encontrado. Use atelier_dc_search e copie o texto exato.");
  const next = text.replace(needle, () => normalize(replace));
  if (file === "logic") new vm.Script(next); // throws on a syntax error; nothing is executed
  else if (unclosed(next) > unclosed(text)) throw new Error("A troca deixa elementos sem fechamento no template.");
  return next;
}

/** @param {string} name @param {any} args @param {{ projectDir: string, protoId: string }} ctx @param {{fs:any, path:any}} deps */
function executeDcTool(name, args, ctx, deps) {
  const rel = FILES[/** @type {keyof typeof FILES} */ (args?.file)];
  if (!rel) return { ok: false, error: 'file deve ser "template" ou "logic".' };
  const abs = deps.path.join(ctx.projectDir, "design", "prototypes", ctx.protoId, rel);
  if (!deps.fs.existsSync(abs)) return { ok: false, error: "Este protótipo não é um .dc.html importado." };
  const text = deps.fs.readFileSync(abs, "utf8");
  if (name === "atelier_dc_search") {
    if (!args.query) return { ok: false, error: "query é obrigatória." };
    return { ok: true, result: { file: rel, hits: searchSource(text, args.query) } };
  }
  const next = replaceSnippet(args.file, text, args.find, args.replace ?? "");
  History.withHistory(ctx.projectDir, ctx.protoId, { label: `Chat alterou ${rel}`, kind: "edit" }, () => writeAtomic(deps, abs, next));
  return { ok: true, result: { message: `${rel} atualizado.` } };
}

/** Source of the elements the request points at (node-id="dc-s12-..."). */
function selectedSources(template, prompt) {
  const ids = new Set(String(prompt || "").match(/dc-s\d+-[\d.]*\d/g) || []);
  return [...ids].slice(0, 4).flatMap((pid) => {
    try {
      const el = locate(template, pid);
      return [`### Elemento selecionado ${pid} (linha ${template.slice(0, el.start).split("\n").length} de dc/template.html)\n\`\`\`html\n${template.slice(el.start, el.end).slice(0, MAX_ELEMENT_CHARS)}\n\`\`\``];
    } catch {
      return [];
    }
  });
}

function buildDcContext({ protoDir, proto, prompt, css }, deps) {
  const template = deps.fs.readFileSync(deps.path.join(protoDir, FILES.template), "utf8");
  const screens = (proto.screens || []).map((/** @type {{id:string}} */ s) => s.id).join(", ");
  return [
    `## Protótipo importado de .dc.html "${proto.id}" (aplicação dinâmica)
A tela é montada em execução a partir de dc/template.html (marcação com {{ dados }}, <sc-for>, <sc-if>) e dc/logic.js (estado e eventos). Telas: ${screens}.
IGNORE a pasta screens/: atelier_write_screen NÃO funciona aqui e é recusada. Não recrie telas.
Para localizar: <tool name="atelier_dc_search">{"file":"template","query":"texto"}</tool>
Para alterar (trecho exato e único; um bloco por chamada):
<tool name="atelier_dc_replace" file="template">
<<<<<<< FIND
trecho atual
=======
trecho novo
>>>>>>> REPLACE
</tool>
Use file="logic" para dc/logic.js. CSS novo (animações, transições): atelier_patch_styles. Termine com atelier_complete.`,
    ...selectedSources(template, prompt),
    css.trim() ? `### styles/proto.css\n\`\`\`css\n${css.slice(0, 9000)}\n\`\`\`` : "",
  ].filter(Boolean).join("\n\n");
}

module.exports = { DC_TOOL_DEFINITIONS, isDcTool, executeDcTool, replaceSnippet, searchSource, buildDcContext };
