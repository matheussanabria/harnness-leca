// @ts-check
"use strict";
// Fences every text of a host answer that was read from a web page before it reaches an agent (EP-31.06 RF6): extracted
// values and error messages, in steps, job status, lists and the journal. Snapshots are already fenced by the session.
const { fence, originOf } = require("../../../ui/server/services/browser/browser-fence");

/** @param {unknown} url @param {unknown} value */
const wrap = (url, value) => fence(originOf(url), typeof value === "string" ? value : JSON.stringify(value));

/** Answer of a step or of finish. @param {any} r */
function fenceStep(r) {
  const body = r.body;
  if (!body) return r;
  if (!r.ok) {
    if (!body.message) return r;
    const message = wrap(body.url, body.message);
    return { ...r, message, body: { ...body, message } };
  }
  if (!body.data || body.data.value === undefined) return r;
  return { ...r, body: { ...body, data: { ...body.data, value: wrap(body.url, body.data.value) } } };
}

/** @param {any} job */
function fenceJob(job) {
  const out = { ...job };
  if (out.error) out.error = wrap(out.startUrl, out.error);
  const extracts = out.result && out.result.extracts;
  if (extracts) {
    out.result = { ...out.result, extracts: Object.fromEntries(Object.entries(extracts).map(([k, v]) => [k, wrap(out.startUrl, v)])) };
  }
  return out;
}

/** @param {any} r */
function fenceList(r) {
  if (!r.ok || !r.body || !Array.isArray(r.body.jobs)) return r;
  return { ...r, body: { ...r.body, jobs: r.body.jobs.map(fenceJob) } };
}

/** @param {any} r */
function fenceEvents(r) {
  if (!r.ok || !r.body || !Array.isArray(r.body.events)) return r;
  const events = r.body.events.map((/** @type {any} */ e) => (e.message ? { ...e, message: wrap(e.url, e.message) } : e));
  return { ...r, body: { ...r.body, events } };
}

/** Evidence text (result.json, events.log) holds values read from pages: fence it. @param {any} r */
function fenceEvidence(r) {
  const file = r.ok && r.body && r.body.file;
  if (!file || file.encoding !== "utf8" || typeof file.content !== "string") return r;
  return { ...r, body: { ...r.body, file: { ...file, content: wrap(undefined, file.content) } } };
}

module.exports = { fenceStep, fenceJob, fenceList, fenceEvents, fenceEvidence };
