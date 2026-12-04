// @ts-check
// `memory.js search --project <slug> [--agent <id>] --query <text> | --rebuild` (EP-33.19).
const { opt, flag, CliError } = require("../cli");
const scope = require("./agent-scope");
const { searchMemory, rebuildIndex } = require("./search");

/** @param {string[]} argv @param {{ log: Function, error?: Function }} io @param {{ daiPath?: string|null }} [o] */
function runSearch(argv, io = console, o = {}) {
  const base = { slug: opt("project", argv) || "", agentId: opt("agent", argv) || undefined, ...o };
  const query = opt("query", argv) || "";
  const rebuild = flag("rebuild", argv);
  if (!base.slug || (!query && !rebuild)) {
    throw new CliError("Uso: node tools/memory.js search --project <slug> [--agent <id>] (--query <texto> | --rebuild)");
  }
  try {
    if (rebuild) {
      const done = rebuildIndex(base);
      if (!done.available) throw new CliError("índice indisponível", 1);
      io.log(`índice reconstruído: ${done.count} item(ns)`);
      if (!query) return;
    }
    const { available, items } = searchMemory({ ...base, query });
    if (!available) throw new CliError("índice indisponível: a busca não funciona agora; a memória continua nos arquivos", 1);
    if (!items.length) return io.log("nada encontrado");
    for (const i of items) io.log(`[${i.layer}${i.essential ? ", essencial" : ""}] ${i.name}: ${i.description}`);
  } catch (err) {
    if (err instanceof scope.AgentMemoryError) throw new CliError(err.message, err.code);
    throw err;
  }
}

module.exports = { runSearch };
