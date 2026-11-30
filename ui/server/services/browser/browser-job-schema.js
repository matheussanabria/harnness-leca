// @ts-check
"use strict";
/**
 * browser-job@1 validator (EP-31.01, ADR-022 decision 7). Pure, no I/O.
 * A job is the envelope of one browser automation: who asked, where it may go, how long it may run and, in
 * `script` mode, the steps to run. In `interactive` mode an agent sends steps later through the MCP server (31.05);
 * each of those goes through validateStep with the job's allow list.
 * Problems use the motion@1 shape `{ path, code, message }`; unknown keys are errors, never dropped.
 */
const { isObject, checkKeys, ID_RE } = require("../video-schema-common");
const { checkUrl, isValidDomainPattern } = require("./browser-job-url");
const { validateStep } = require("./browser-job-steps");

/** @typedef {{ path: string, code: string, message: string }} Issue */
/**
 * @typedef {{ schema: "browser-job@1", title: string, requestedBy: { kind: "agent" | "human" | "routine", id: string, engine?: string },
 *   project?: string, mode: "script" | "interactive", startUrl: string, allowDomains: string[], steps: object[],
 *   timeoutMs: number, priority: "low" | "normal" | "high", sessionRef?: string }} BrowserJob
 */

const SCHEMA = "browser-job@1";
const KEYS = ["schema", "title", "requestedBy", "project", "mode", "startUrl", "allowDomains", "steps", "timeoutMs", "priority", "sessionRef"];
const REQUESTER_KINDS = ["agent", "human", "routine"];
const ENGINES = ["claude", "codex", "gemini", "opencode", "external"];
const PRIORITIES = ["low", "normal", "high"];
const LIMITS = { titleMax: 120, domainsMax: 20, stepsMax: 100, timeoutMin: 5000, timeoutMax: 30 * 60 * 1000, timeoutDefault: 5 * 60 * 1000 };

/** @param {Issue[]} errors @param {unknown} r */
function checkRequester(errors, r) {
  if (!isObject(r)) { errors.push({ path: "requestedBy", code: "invalid_requester", message: "requestedBy must be { kind, id, engine? }" }); return; }
  checkKeys(errors, r, ["kind", "id", "engine"], "requestedBy");
  if (!REQUESTER_KINDS.includes(/** @type {string} */ (r.kind))) errors.push({ path: "requestedBy.kind", code: "invalid_requester", message: `kind must be one of ${REQUESTER_KINDS.join(", ")}` });
  if (!(typeof r.id === "string" && ID_RE.test(r.id))) errors.push({ path: "requestedBy.id", code: "invalid_requester", message: "id must be 1 to 64 letters, digits, _ or -" });
  if (r.engine !== undefined && !ENGINES.includes(/** @type {string} */ (r.engine))) errors.push({ path: "requestedBy.engine", code: "invalid_requester", message: `engine must be one of ${ENGINES.join(", ")}` });
  if (r.kind === "agent" && r.engine === undefined) errors.push({ path: "requestedBy.engine", code: "invalid_requester", message: "an agent request names its engine" });
}

/**
 * @param {unknown} doc
 * @returns {{ ok: boolean, errors: Issue[], job?: BrowserJob }}
 */
function validateBrowserJob(doc) {
  /** @type {Issue[]} */
  const errors = [];
  if (!isObject(doc)) return { ok: false, errors: [{ path: "", code: "invalid_document", message: "job must be an object" }] };
  checkKeys(errors, doc, KEYS, "");
  if (doc.schema !== SCHEMA) errors.push({ path: "schema", code: "invalid_schema", message: `schema must be "${SCHEMA}"` });
  const title = typeof doc.title === "string" ? doc.title.trim() : "";
  if (!title || title.length > LIMITS.titleMax) errors.push({ path: "title", code: "invalid_title", message: `title must be 1 to ${LIMITS.titleMax} characters` });
  checkRequester(errors, doc.requestedBy);
  if (doc.project !== undefined && !(typeof doc.project === "string" && ID_RE.test(doc.project))) errors.push({ path: "project", code: "invalid_project", message: "project must be a project slug" });
  if (doc.sessionRef !== undefined && !(typeof doc.sessionRef === "string" && ID_RE.test(doc.sessionRef))) errors.push({ path: "sessionRef", code: "invalid_session", message: "sessionRef must be 1 to 64 letters, digits, _ or -" });

  const domains = Array.isArray(doc.allowDomains) ? doc.allowDomains.map((d) => (typeof d === "string" ? d.toLowerCase() : d)) : null;
  if (!domains || !domains.length || domains.length > LIMITS.domainsMax) {
    errors.push({ path: "allowDomains", code: "invalid_domains", message: `allowDomains must list 1 to ${LIMITS.domainsMax} domains` });
  } else {
    domains.forEach((d, i) => { if (!isValidDomainPattern(d)) errors.push({ path: `allowDomains[${i}]`, code: "invalid_domains", message: "domain must look like example.com or *.example.com" }); });
  }
  const allow = /** @type {string[]} */ (domains || []);
  checkUrl(errors, doc.startUrl, "startUrl", allow);

  const mode = doc.mode;
  if (mode !== "script" && mode !== "interactive") errors.push({ path: "mode", code: "invalid_mode", message: "mode must be script or interactive" });
  const steps = doc.steps;
  if (mode === "script") {
    if (!Array.isArray(steps) || !steps.length || steps.length > LIMITS.stepsMax) {
      errors.push({ path: "steps", code: "invalid_steps", message: `a script job needs 1 to ${LIMITS.stepsMax} steps` });
    } else {
      steps.forEach((s, i) => errors.push(...validateStep(s, { allowDomains: allow, at: `steps[${i}]` })));
    }
  } else if (mode === "interactive" && steps !== undefined) {
    errors.push({ path: "steps", code: "invalid_steps", message: "an interactive job sends its steps later, not in the request" });
  }

  const timeoutMs = doc.timeoutMs === undefined ? LIMITS.timeoutDefault : doc.timeoutMs;
  if (!(Number.isInteger(timeoutMs) && /** @type {number} */ (timeoutMs) >= LIMITS.timeoutMin && /** @type {number} */ (timeoutMs) <= LIMITS.timeoutMax)) {
    errors.push({ path: "timeoutMs", code: "invalid_timeout", message: `timeoutMs must be an integer from ${LIMITS.timeoutMin} to ${LIMITS.timeoutMax}` });
  }
  const priority = doc.priority === undefined ? "normal" : doc.priority;
  if (!PRIORITIES.includes(/** @type {string} */ (priority))) errors.push({ path: "priority", code: "invalid_priority", message: `priority must be one of ${PRIORITIES.join(", ")}` });

  if (errors.length) return { ok: false, errors };
  /** @type {BrowserJob} */
  const job = /** @type {any} */ ({
    schema: SCHEMA, title, requestedBy: doc.requestedBy, mode, startUrl: doc.startUrl, allowDomains: allow,
    steps: mode === "script" ? steps : [], timeoutMs, priority,
  });
  if (doc.project !== undefined) job.project = /** @type {string} */ (doc.project);
  if (doc.sessionRef !== undefined) job.sessionRef = /** @type {string} */ (doc.sessionRef);
  return { ok: true, errors: [], job };
}

/** Whether any declared step submits data outside (decision 8: such a job is never retried on its own). @param {BrowserJob} job */
const hasSubmittingStep = (job) => job.steps.some((s) => /** @type {any} */ (s).submits === true);

module.exports = { validateBrowserJob, hasSubmittingStep, SCHEMA, LIMITS, ENGINES };
