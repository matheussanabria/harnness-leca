// @ts-check
"use strict";
/**
 * Lifecycle of a browser job (EP-31.01 RF6, ADR-022 decisions 1, 8 and 9). Pure.
 * `requires_input` covers login, CAPTCHA and an external submission whose result is unknown;
 * `waiting_approval` holds a sensitive step until a person approves it (31.07).
 * Final states never change again. `interrupted` is not final: a person may queue it again or cancel it,
 * but nothing moves it on its own.
 */

const STATES = ["queued", "running", "waiting_approval", "requires_input", "succeeded", "failed", "cancelled", "interrupted", "expired"];
const FINAL = ["succeeded", "failed", "cancelled", "expired"];

/** @type {Record<string, string[]>} */
const TRANSITIONS = {
  queued: ["running", "cancelled", "expired", "interrupted"],
  running: ["waiting_approval", "requires_input", "succeeded", "failed", "cancelled", "interrupted"],
  waiting_approval: ["running", "cancelled", "expired", "interrupted"],
  requires_input: ["running", "cancelled", "expired", "interrupted"],
  interrupted: ["queued", "requires_input", "cancelled"],
  succeeded: [],
  failed: [],
  cancelled: [],
  expired: [],
};

/** @param {string} from @param {string} to */
function canTransition(from, to) {
  return Object.hasOwn(TRANSITIONS, from) && TRANSITIONS[from].includes(to);
}

/**
 * A job interrupted after a submitting step goes back to the queue only through `requires_input`, where a person
 * confirms the outside state first (decision 8).
 * @param {string} from @param {string} to @param {{ unknownSubmission?: boolean }} [ctx]
 * @returns {{ ok: true } | { ok: false, code: "invalid_transition" | "unknown_submission", message: string }}
 */
function checkTransition(from, to, ctx = {}) {
  if (from === "interrupted" && to === "queued" && ctx.unknownSubmission) {
    return { ok: false, code: "unknown_submission", message: "check the outside state first (requires_input)" };
  }
  if (canTransition(from, to)) return { ok: true };
  const why = FINAL.includes(from) ? `"${from}" is final` : `"${from}" cannot go to "${to}"`;
  return { ok: false, code: "invalid_transition", message: why };
}

/**
 * What a job that was running when the host stopped becomes at boot (RF7).
 * A job that already ran a submitting step keeps the mark so a person checks the outside state first.
 * @param {{ status: string, submitted?: boolean }} job
 * @returns {{ status: "interrupted", unknownSubmission: boolean } | null} null when nothing changes
 */
function onHostRestart(job) {
  if (!["running", "waiting_approval", "requires_input"].includes(job.status)) return null;
  return { status: "interrupted", unknownSubmission: job.submitted === true };
}

module.exports = { STATES, FINAL, TRANSITIONS, canTransition, checkTransition, onHostRestart };
