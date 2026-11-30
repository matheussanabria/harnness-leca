// @ts-check
"use strict";
/**
 * Step rules of browser-job@1 (EP-31.01). The same validator serves the steps declared in a script job and the
 * steps an agent sends one by one in an interactive job (EP-31.05). Pure, no I/O.
 */
const { isObject, checkKeys, ID_RE } = require("../video-schema-common");
const { checkUrl } = require("./browser-job-url");

/** @typedef {import("./browser-job-schema").Issue} Issue */

const OPS = ["goto", "click", "fill", "select", "press", "waitFor", "snapshot", "screenshot", "extract", "download"];
// Keys allowed per op, besides "op" and the optional step "id".
/** @type {Record<string, string[]>} */
const OP_KEYS = {
  goto: ["url"],
  click: ["target", "submits"],
  fill: ["target", "value", "secret"],
  select: ["target", "value"],
  press: ["key", "target", "submits"],
  waitFor: ["target", "text", "timeoutMs"],
  snapshot: [],
  screenshot: ["name"],
  extract: ["name", "target", "as"],
  download: ["target", "name", "submits"],
};
const TARGET_KINDS = ["ref", "role", "text", "label", "css"];
const REF_RE = /^e\d{1,6}$/;
const ROLE_RE = /^[a-z]{2,32}$/;
const KEY_RE = /^[A-Za-z0-9+]{1,32}$/;
const SECRET_RE = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const MAX_TEXT = 500;
const MAX_VALUE = 2000;
const REDACTED = "[redacted]";

/** @param {unknown} v @param {number} max */
const isText = (v, max) => typeof v === "string" && v.length > 0 && v.length <= max;

/**
 * A target names one element: a snapshot ref ("e12"), a role with an optional accessible name, a visible text,
 * a form label or, as the last resort, a CSS selector.
 * @param {Issue[]} errors @param {unknown} t @param {string} at
 */
function checkTarget(errors, t, at) {
  if (!isObject(t)) { errors.push({ path: at, code: "invalid_target", message: "target must be an object" }); return; }
  checkKeys(errors, t, [...TARGET_KINDS, "name"], at);
  const kinds = TARGET_KINDS.filter((k) => t[k] !== undefined);
  if (kinds.length !== 1) {
    errors.push({ path: at, code: "invalid_target", message: `target needs exactly one of ${TARGET_KINDS.join(", ")}` });
    return;
  }
  const kind = kinds[0];
  const ok = kind === "ref" ? typeof t.ref === "string" && REF_RE.test(t.ref)
    : kind === "role" ? typeof t.role === "string" && ROLE_RE.test(t.role)
    : isText(t[kind], MAX_TEXT);
  if (!ok) errors.push({ path: `${at}.${kind}`, code: "invalid_target", message: `target ${kind} is not valid` });
  if (t.name !== undefined && (kind !== "role" || !isText(t.name, MAX_TEXT))) {
    errors.push({ path: `${at}.name`, code: "invalid_target", message: "name goes only with role, up to 500 characters" });
  }
}

/**
 * @param {unknown} step
 * @param {{ allowDomains: string[], at?: string }} ctx
 * @returns {Issue[]}
 */
function validateStep(step, ctx) {
  const at = ctx.at || "step";
  /** @type {Issue[]} */
  const errors = [];
  if (!isObject(step)) return [{ path: at, code: "invalid_step", message: "step must be an object" }];
  const op = step.op;
  if (typeof op !== "string" || !OPS.includes(op)) return [{ path: `${at}.op`, code: "invalid_op", message: `op must be one of ${OPS.join(", ")}` }];
  checkKeys(errors, step, ["op", "id", ...OP_KEYS[op]], at);
  if (step.id !== undefined && !(typeof step.id === "string" && ID_RE.test(step.id))) {
    errors.push({ path: `${at}.id`, code: "invalid_id", message: "id must be 1 to 64 letters, digits, _ or -" });
  }
  const needsTarget = ["click", "fill", "select", "download"].includes(op);
  if (needsTarget || (step.target !== undefined)) checkTarget(errors, step.target, `${at}.target`);
  if (step.submits !== undefined && typeof step.submits !== "boolean") {
    errors.push({ path: `${at}.submits`, code: "invalid_submits", message: "submits must be a boolean" });
  }
  if (op === "goto") checkUrl(errors, step.url, `${at}.url`, ctx.allowDomains);
  if (op === "fill") {
    const hasValue = step.value !== undefined;
    const hasSecret = step.secret !== undefined;
    if (hasValue === hasSecret) errors.push({ path: at, code: "invalid_fill", message: "fill needs value or secret, never both" });
    else if (hasValue && !(typeof step.value === "string" && step.value.length <= MAX_VALUE)) errors.push({ path: `${at}.value`, code: "invalid_fill", message: `value must be a string up to ${MAX_VALUE} characters` });
    else if (hasSecret && !(typeof step.secret === "string" && SECRET_RE.test(step.secret))) errors.push({ path: `${at}.secret`, code: "invalid_fill", message: "secret must be a vault name (a-z, 0-9, . _ -)" });
  }
  if (op === "select" && !isText(step.value, MAX_TEXT)) errors.push({ path: `${at}.value`, code: "invalid_value", message: "value must be a string of 1 to 500 characters" });
  if (op === "press" && !(typeof step.key === "string" && KEY_RE.test(step.key))) errors.push({ path: `${at}.key`, code: "invalid_key", message: "key must be a key name like Enter or Control+A" });
  if (op === "waitFor") {
    if ((step.target === undefined) === (step.text === undefined)) errors.push({ path: at, code: "invalid_wait", message: "waitFor needs target or text, not both" });
    if (step.text !== undefined && !isText(step.text, MAX_TEXT)) errors.push({ path: `${at}.text`, code: "invalid_wait", message: "text must be 1 to 500 characters" });
    const t = step.timeoutMs;
    if (t !== undefined && !(Number.isInteger(t) && /** @type {number} */ (t) >= 100 && /** @type {number} */ (t) <= 60000)) errors.push({ path: `${at}.timeoutMs`, code: "invalid_timeout", message: "timeoutMs must be an integer from 100 to 60000" });
  }
  if (["screenshot", "extract", "download"].includes(op) && !(typeof step.name === "string" && ID_RE.test(step.name))) {
    errors.push({ path: `${at}.name`, code: "invalid_name", message: "name must be 1 to 64 letters, digits, _ or -" });
  }
  if (op === "extract" && step.as !== undefined && !["text", "table"].includes(/** @type {string} */ (step.as))) {
    errors.push({ path: `${at}.as`, code: "invalid_extract", message: "as must be text or table" });
  }
  return errors;
}

/**
 * Copy of a step that is safe to store in an event: a fill value never leaves the worker (RF4).
 * @template {Record<string, unknown>} S
 * @param {S} step
 * @returns {S}
 */
function redactStep(step) {
  if (!isObject(step) || step.op !== "fill" || step.value === undefined) return step;
  return { ...step, value: REDACTED };
}

module.exports = { validateStep, redactStep, OPS, REDACTED };
