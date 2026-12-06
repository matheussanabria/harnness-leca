// @ts-check
// `memory.js save|recall|propose --agent <id> --project <slug>` (EP-33). Approval is done by a person in the UI only.
const { opt, flag, CliError } = require("../cli");
const scope = require("./agent-scope");
const { proposeLesson } = require("./lessons");

/** @param {string} subcmd @param {string[]} argv @param {{ log: Function }} io @param {{ daiPath?: string|null }} [o] */
function runAgent(subcmd, argv, io = console, o = {}) {
  const base = { slug: opt("project", argv) || "", agentId: opt("agent", argv) || "", ...o };
  const item = {
    name: opt("name", argv) || "",
    description: opt("description", argv) || "",
    body: opt("body", argv) || "",
    type: /** @type {any} */ (opt("type", argv) || "reference"),
    source: opt("source", argv),
  };
  try {
    if (subcmd === "recall") return io.log(JSON.stringify(scope.recallAgentMemory(base)));
    if (subcmd === "propose") {
      const lesson = proposeLesson({ ...base, ...item });
      return io.log(`pendente ${lesson.id} aguarda aprovação de uma pessoa`);
    }
    const result = scope.saveAgentMemory({ ...base, item, options: { update: opt("update", argv), forceNew: flag("force-new", argv) } });
    return io.log(`${result.status} ${result.path} ${result.reason}`);
  } catch (err) {
    if (err instanceof scope.AgentMemoryError) throw new CliError(err.message, err.code);
    throw err;
  }
}

module.exports = { runAgent };
