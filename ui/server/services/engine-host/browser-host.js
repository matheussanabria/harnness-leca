// @ts-check
// Wires the browser worker into the engine host (EP-31.02). HARNESS_BROWSER_WORKER=0 turns it off. Fails open: if the
// database cannot be opened, the host keeps serving chat runs and the browser routes answer 503 browser_off.
const path = require("path");
const { ROOT } = require("../../../../tools/lib/root");
const { getDb } = require("../../db/connection");
const { createBrowserJobsRepo } = require("../../db/repos/browser-jobs.repo");
const { createBrowserPool } = require("../browser/browser-launch");
const { createBrowserWorker } = require("../browser/browser-worker.service");
const { createInteractiveSessions } = require("../browser/browser-interactive.service");
const { createPolicy } = require("../browser/browser-policy");
const { attachEvidence } = require("../browser/browser-evidence");

const JOBS_DIR = path.join(ROOT, "data", "browser-jobs");

/**
 * @param {{ refusing: () => boolean, env?: NodeJS.ProcessEnv }} options
 * @returns {{ repo: ReturnType<typeof createBrowserJobsRepo>, worker: ReturnType<typeof createBrowserWorker>, pool: ReturnType<typeof createBrowserPool>,
 *   interactive: ReturnType<typeof createInteractiveSessions>, policy: ReturnType<typeof createPolicy>, jobsDir: string } | null}
 */
function createBrowserHost({ refusing, env = process.env }) {
  if (env.HARNESS_BROWSER_WORKER === "0") return null;
  try {
    const repo = attachEvidence(createBrowserJobsRepo(getDb()), { jobsDir: JOBS_DIR, rootDir: ROOT });
    const policy = createPolicy({ env });
    const pool = createBrowserPool({ policy });
    const interactive = createInteractiveSessions({ repo, pool, jobsDir: JOBS_DIR, policy });
    const worker = createBrowserWorker({ repo, pool, jobsDir: JOBS_DIR, refusing, policy, othersActive: () => interactive.activeIds().length });
    return { repo, worker, pool, interactive, policy, jobsDir: JOBS_DIR };
  } catch (error) {
    console.warn("[engine-host] browser worker off:", (error && /** @type {any} */ (error).message) || error);
    return null;
  }
}

module.exports = { createBrowserHost, JOBS_DIR };
