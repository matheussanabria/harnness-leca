// @ts-check
"use strict";
// EP-31.11: what the permission card says about a browser step: the action, the element and the page it runs on.
// Element names and addresses come from the web page, so they are quoted, flattened and cut.
const { callHost } = require("../browser-mcp/host-client");

const TOOL = "mcp__harness-browser__browser_step";
const VERBS = /** @type {Record<string, string>} */ ({ click: "clicar", press: "pressionar tecla", goto: "abrir", fill: "preencher", select: "selecionar", download: "baixar" });

const clean = (/** @type {unknown} */ v, max = 120) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

/** "link \"Learn more\"" for a ref found in the last snapshot of the job. */
function nameOfRef(/** @type {string} */ ref, /** @type {any[]} */ events) {
  const last = [...events].reverse().find((e) => typeof e.snapshot === "string");
  if (!last || !/^[\w-]+$/.test(ref)) return "";
  const line = String(last.snapshot).split("\n").find((l) => l.includes(`[ref=${ref}]`));
  const m = line && /-\s+(\w+)(?:\s+"((?:[^"\\]|\\.)*)")?/.exec(line);
  return m ? `${m[1]}${m[2] ? ` "${clean(m[2], 80)}"` : ""}` : "";
}

/** @param {any} target @param {any[]} events */
function describeTarget(target, events) {
  if (!target) return "";
  if (target.ref) return nameOfRef(String(target.ref), events) || `elemento ${clean(target.ref, 20)} (nome não identificado)`;
  if (target.role) return `${clean(target.role, 30)}${target.name ? ` "${clean(target.name, 80)}"` : ""}`;
  const key = ["label", "text", "css"].find((k) => target[k]);
  return key ? `${key} "${clean(target[key], 80)}"` : "";
}

/**
 * Text for the card, or null when the tool is not a browser step. Lookup failures still describe the action.
 * @param {string} tool @param {any} input @param {typeof callHost} [call]
 * @returns {Promise<string | null>}
 */
async function browserCard(tool, input, call = callHost) {
  const step = input && input.step;
  if (tool !== TOOL || !step) return null;
  const base = `/browser/jobs/${encodeURIComponent(String(input.id))}`;
  const [job, journal] = await Promise.all([call("GET", base), call("GET", `${base}/events?from=0`)]);
  const events = (journal.ok && journal.body && journal.body.events) || [];
  const visited = [...events].reverse().find((e) => e.url)?.url;
  const start = job.ok && job.body && job.body.job && job.body.job.startUrl;
  const page = visited ? `Página: ${clean(visited, 200)}` : start ? `Página inicial do job: ${clean(start, 200)}` : "Página não identificada";
  const parts = [
    `Navegador: ${VERBS[step.op] || clean(step.op, 20)}`,
    step.key ? clean(step.key, 20) : "",
    step.url ? clean(step.url, 200) : "",
    describeTarget(step.target, events),
  ].filter(Boolean);
  return `${parts.join(" ")}${step.submits ? " (envia dados)" : ""}. ${page}`;
}

module.exports = { browserCard };
