// @ts-check
"use strict";
/**
 * Evidence of a browser job (EP-31.04). When a job ends, its folder (screenshots and downloads written by the session)
 * gets `result.json` and `events.log`, and the folder is registered as one `browser.run` artifact (EP-25.03), so the
 * result can be found after the interface or the chat is closed. Registration fails open: the job state never depends on it.
 */
const fs = require("fs");
const path = require("path");
const { hashFile } = require("../artifacts/artifact-canvas");
const { getStore } = require("../artifacts/artifact-registry.service");
const { redactStep } = require("./browser-job-steps");

const NAME_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
const IMAGE_EXT = new Set([".png", ".jpg", ".jpeg", ".webp"]);
const DEFAULT_MAX_IMAGE = 1024 * 1024;
const MAX_TEXT = 200_000;
const RUN_TYPE = "browser.run";
const FALLBACK_OWNER = "_geral";

/** @param {string} name @returns {"result" | "log" | "screenshot" | "download"} */
function kindOf(name) {
  if (name === "result.json") return "result";
  if (name === "events.log") return "log";
  return IMAGE_EXT.has(path.extname(name).toLowerCase()) ? "screenshot" : "download";
}

/** Event as it is written to the log: fill values redacted, one JSON object per line. @param {any} e */
const logLine = (e) => JSON.stringify(e && e.step ? { ...e, step: redactStep(e.step) } : e);

/**
 * Writes result.json and events.log into the job folder.
 * @param {{ dir: string, job: any, events: any[] }} p
 */
function writeSummary({ dir, job, events }) {
  fs.mkdirSync(dir, { recursive: true });
  const summary = {
    id: job.id, title: job.title, status: job.status, code: job.code ?? null, error: job.error ?? null,
    requester: job.requester, project: job.project ?? null, startUrl: job.startUrl,
    startedAt: job.startedAt ?? null, finishedAt: job.finishedAt ?? null, result: job.result ?? null,
  };
  fs.writeFileSync(path.join(dir, "result.json"), JSON.stringify(summary, null, 2));
  fs.writeFileSync(path.join(dir, "events.log"), `${events.map(logLine).join("\n")}\n`);
}

/** Files of a job folder with kind, size and sha256, sorted by name. @param {string} dir */
function listFiles(dir) {
  let names = [];
  try { names = fs.readdirSync(dir); } catch { return []; }
  return names.filter((n) => NAME_RE.test(n)).sort().flatMap((name) => {
    const abs = path.join(dir, name);
    try {
      const st = fs.statSync(abs);
      return st.isFile() ? [{ name, kind: kindOf(name), size: st.size, hash: hashFile(abs) }] : [];
    } catch { return []; }
  });
}

/**
 * Called once a job has ended. Returns the artifact id, or null when nothing was registered (the reason goes to `log`).
 * @param {{ job: any, jobsDir: string, readEvents: (id: string) => any[], rootDir: string, log?: (m: string) => void,
 *   artifacts?: { register: (input: any) => { artifact: { id: string } } } | null }} p
 */
function registerEvidence({ job, jobsDir, readEvents, rootDir, log = () => {}, artifacts }) {
  try {
    const dir = path.join(jobsDir, job.id);
    writeSummary({ dir, job, events: readEvents(job.id) });
    const store = artifacts === undefined ? getStore() : artifacts;
    if (!store) { log(`evidence of ${job.id} written; the artifact registry is off`); return null; }
    const rel = path.relative(rootDir, dir).split(path.sep).join("/");
    const files = listFiles(dir).map((f) => ({ path: `${rel}/${f.name}`, contentHash: f.hash }));
    const title = String(job.title || job.id).slice(0, 200);
    return store.register({ type: RUN_TYPE, owner: job.project || FALLBACK_OWNER, title, sourceKey: `browser:${job.id}`, files, actor: "browser-worker" }).artifact.id;
  } catch (error) {
    log(`evidence of ${job.id} not registered: ${(error && /** @type {any} */ (error).message) || error}`);
    return null;
  }
}

/** @param {string} jobsDir @param {string} id */
const evidenceList = (jobsDir, id) => listFiles(path.join(jobsDir, id));

/**
 * One evidence file. Text up to 200 KB comes as text; an image up to `maxImage` bytes as base64; anything else, and
 * larger images, as path, size and hash only. Refuses names that are not plain file names.
 * @param {string} jobsDir @param {string} id @param {string} name @param {{ maxImage?: number }} [opts]
 * @returns {{ ok: true, file: any } | { ok: false, code: string, message: string }}
 */
function readEvidence(jobsDir, id, name, opts = {}) {
  if (typeof name !== "string" || !NAME_RE.test(name) || name.includes("..")) return { ok: false, code: "invalid_name", message: "evidence name must be a plain file name" };
  const abs = path.join(jobsDir, id, name);
  const meta = listFiles(path.join(jobsDir, id)).find((f) => f.name === name);
  if (!meta) return { ok: false, code: "not_found", message: `no evidence "${name}" for job ${id}` };
  const maxImage = opts.maxImage ?? (Number(process.env.HARNESS_BROWSER_EVIDENCE_MAX_IMAGE) || DEFAULT_MAX_IMAGE);
  if (meta.kind === "screenshot") {
    if (meta.size > maxImage) return { ok: true, file: { ...meta, path: abs, omitted: "too_large" } };
    return { ok: true, file: { ...meta, encoding: "base64", content: fs.readFileSync(abs).toString("base64") } };
  }
  if (meta.kind === "download") return { ok: true, file: { ...meta, path: abs, omitted: "binary" } };
  const text = fs.readFileSync(abs, "utf8");
  return { ok: true, file: { ...meta, encoding: "utf8", content: text.slice(0, MAX_TEXT), truncated: text.length > MAX_TEXT } };
}

const ENDED = new Set(["succeeded", "failed", "cancelled", "requires_input", "interrupted", "expired"]);

/**
 * Makes every end of a job register its evidence: wraps repo.setStatus, so the script worker and the interactive
 * sessions are covered at one point. A problem is written to the job journal and never changes the job state.
 * @param {any} repo @param {{ jobsDir: string, rootDir: string, artifacts?: any, log?: (m: string) => void }} o
 */
function attachEvidence(repo, o) {
  const original = repo.setStatus.bind(repo);
  const note = (/** @type {string} */ id, /** @type {string} */ message) => {
    try { repo.appendEvents(id, [{ seq: repo.get(id).lastSeq + 1, at: Date.now(), type: "evidence", message }]); } catch { /* journal gone */ }
  };
  repo.setStatus = (/** @type {string} */ id, /** @type {string} */ to, /** @type {any} */ extra) => {
    const r = original(id, to, extra);
    if (r.ok && ENDED.has(to)) {
      registerEvidence({ job: r.job, jobsDir: o.jobsDir, rootDir: o.rootDir, artifacts: o.artifacts, readEvents: (j) => repo.readEvents(j, 0),
        log: (m) => { o.log?.(m); note(id, m); } });
    }
    return r;
  };
  return repo;
}

module.exports = { attachEvidence, registerEvidence, evidenceList, readEvidence, writeSummary, listFiles, kindOf, RUN_TYPE, FALLBACK_OWNER };
