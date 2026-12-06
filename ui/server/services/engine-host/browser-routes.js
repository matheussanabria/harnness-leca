// @ts-check
// Browser job routes of the engine host (EP-31.02). The host token is checked by host-routes.js before these run.
//   POST /browser/jobs               create (browser-job@1); 400 with { errors } when invalid or refused by the
//                                    operator policy (EP-31.06), 503 while draining
//   GET  /browser/jobs               list (?status, ?project, ?limit)
//   GET  /browser/jobs/:id           one job, fill values redacted
//   GET  /browser/jobs/:id/events    journal from ?from (seq)
//   POST /browser/jobs/:id/cancel    cancel a queued or running job (script or interactive)
//   POST /browser/jobs/:id/step      EP-31.05: run one step of an interactive job ({ step }); opens the session first
//   POST /browser/jobs/:id/finish    EP-31.05: end an interactive session as succeeded
const crypto = require("crypto");
const { validateBrowserJob } = require("../browser/browser-job-schema");
const { redactStep } = require("../browser/browser-job-steps");
const { createPolicy } = require("../browser/browser-policy");
const { evidenceList, readEvidence } = require("../browser/browser-evidence");

const JOB_PATH = /^\/browser\/jobs\/(bj-[a-f0-9]{16})(?:\/(events|cancel|step|finish|evidence(?:\/[^/]*)?))?$/;

/** @param {any} job */
function view(job) {
  const spec = job.spec || {};
  return { ...job, spec: { ...spec, steps: (spec.steps || []).map(redactStep) } };
}

/**
 * @param {{ method: string, url: URL, req: import("http").IncomingMessage, res: import("http").ServerResponse,
 *   json: (res: import("http").ServerResponse, status: number, body: unknown) => void, body: (req: import("http").IncomingMessage) => Promise<any>,
 *   browser: { repo: any, worker: any, interactive?: any, policy?: ReturnType<typeof createPolicy>, jobsDir?: string } | null | undefined, refusing: () => boolean }} c
 * @returns {Promise<boolean>} true when the route was handled
 */
async function handleBrowserRoute({ method, url, req, res, json, body, browser, refusing }) {
  if (!url.pathname.startsWith("/browser/")) return false;
  if (!browser) { json(res, 503, { error: "browser worker is off on this host", code: "browser_off" }); return true; }
  const { repo, worker } = browser;

  if (url.pathname === "/browser/jobs" && method === "POST") {
    if (refusing()) { json(res, 503, { error: "host is restarting; try again shortly", code: "host-restarting" }); return true; }
    const data = await body(req);
    const checked = validateBrowserJob(data);
    if (!checked.ok) { json(res, 400, { error: "invalid browser-job@1", errors: checked.errors }); return true; }
    const refused = await (browser.policy || createPolicy()).checkJob(checked.job);
    if (refused.length) { json(res, 400, { error: "refused by the browser policy", code: refused[0].code, errors: refused }); return true; }
    const id = `bj-${crypto.randomBytes(8).toString("hex")}`;
    repo.insert({ id, job: checked.job });
    worker.kick();
    json(res, 201, { id, job: view(repo.get(id)) });
    return true;
  }
  if (url.pathname === "/browser/jobs" && method === "GET") {
    const limit = Number(url.searchParams.get("limit")) || undefined;
    const jobs = repo.list({ status: url.searchParams.get("status") || undefined, project: url.searchParams.get("project") || undefined, limit });
    json(res, 200, { jobs: jobs.map((/** @type {any} */ j) => { const { spec, ...rest } = j; return rest; }) });
    return true;
  }
  const m = JOB_PATH.exec(url.pathname);
  if (!m) { json(res, 404, { error: "unknown browser route" }); return true; }
  const [, id, sub] = m;
  const job = repo.get(id);
  if (!job) { json(res, 404, { error: "job not found" }); return true; }
  if (!sub && method === "GET") { json(res, 200, { job: view(job) }); return true; }
  if (sub === "events" && method === "GET") {
    const from = Math.max(0, Number(url.searchParams.get("from")) || 0);
    json(res, 200, { events: repo.readEvents(id, from), lastSeq: repo.get(id).lastSeq });
    return true;
  }
  if (sub && sub.startsWith("evidence") && method === "GET" && browser.jobsDir) {
    const name = sub.length > "evidence".length ? decodeURIComponent(sub.slice("evidence/".length)) : "";
    if (!name) { json(res, 200, { files: evidenceList(browser.jobsDir, id) }); return true; }
    const r = readEvidence(browser.jobsDir, id, name);
    json(res, r.ok ? 200 : /** @type {any} */ (r).code === "not_found" ? 404 : 400, r);
    return true;
  }
  if (sub === "cancel" && method === "POST") {
    const r = worker.cancel(id);
    json(res, r.ok ? 202 : 409, r);
    return true;
  }
  if (sub === "step" && method === "POST" && browser.interactive) {
    if (refusing() && job.status === "queued") { json(res, 503, { error: "host is restarting; try again shortly", code: "host-restarting" }); return true; }
    const data = await body(req);
    const r = await browser.interactive.step(id, data && data.step);
    json(res, r.ok ? 200 : r.code === "not_found" ? 404 : r.code === "invalid_step" ? 400 : 409, r);
    return true;
  }
  if (sub === "finish" && method === "POST" && browser.interactive) {
    const r = await browser.interactive.finish(id);
    json(res, r.ok ? 200 : 409, r);
    return true;
  }
  json(res, 405, { error: "method not allowed" });
  return true;
}

module.exports = { handleBrowserRoute };
