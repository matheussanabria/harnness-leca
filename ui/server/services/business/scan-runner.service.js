// @ts-check
// Scan runner (EP-38.04). In-process and asynchronous: start() returns at once, the work continues in the background and
// the scan row is the source of truth (poll it). Failure of a page keeps what already came and ends partially_completed;
// caps stop the run before it grows; cancel is checked between pages; a rerun never duplicates places (repo.saveRecord).
const { validatePlaceRecord, ProviderError, providerPortGaps } = require("./scan-contracts");
const { suggestDuplicates } = require("./duplicates");

const MAX_RETRIES = 3;

/**
 * @param {{ repo: any, providers: any[], sleep?: (ms: number) => Promise<void>, now?: () => number, backoffMs?: number }} deps
 */
function createScanRunner({ repo, providers, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), now = Date.now, backoffMs = 1000 }) {
  const byId = new Map();
  for (const p of providers) {
    const gaps = providerPortGaps(p);
    if (gaps.length) throw new Error(`Provider "${p?.id}" does not fulfil the port: ${gaps.join(", ")}`);
    byId.set(p.id, p);
  }
  /** @type {Map<string, Promise<void>>} */
  const running = new Map();

  /** @param {any} scan */
  async function run(scan) {
    const provider = byId.get(scan.provider);
    const caps = scan.params.caps;
    const counts = { found: 0, saved: 0, newPlaces: 0, skipped: 0, pages: 0 };
    let costUsd = 0;
    let requests = 0;
    let page = 0;
    /** @type {{ code: string, message: string } | null} */
    let failure = null;
    let capReached = false;
    const progress = () => repo.setProgress(scan.id, { counts, costUsd, requests });
    const touched = [];

    while (true) {
      if (repo.getScan(scan.id)?.status === "cancelled") return;
      if (requests >= caps.maxRequests || costUsd > caps.maxCostUsd) {
        capReached = true;
        break;
      }
      /** @type {any} */
      let result = null;
      for (let attempt = 0; attempt <= MAX_RETRIES && !result; attempt++) {
        try {
          result = await provider.search(scan.area, scan.segment, { page, limit: Math.max(1, caps.maxResults - counts.saved) });
        } catch (error) {
          const e = /** @type {any} */ (error);
          const retryable = e instanceof ProviderError && e.retryable;
          if (!retryable || attempt === MAX_RETRIES) {
            failure = { code: e?.code || "provider_error", message: String(e?.message || e) };
            break;
          }
          await sleep(backoffMs * 2 ** attempt);
        }
      }
      if (!result) break;
      requests += result.requestsUsed ?? 1;
      costUsd += result.costUsd ?? 0;
      counts.pages += 1;
      for (const raw of result.records) {
        counts.found += 1;
        const checked = validatePlaceRecord(raw);
        if (!checked.ok) {
          counts.skipped += 1;
          continue;
        }
        if (counts.saved >= caps.maxResults) {
          capReached = true;
          break;
        }
        const saved = repo.saveRecord(scan.id, checked.value, now());
        counts.saved += 1;
        if (saved.created) counts.newPlaces += 1;
        touched.push(saved.establishmentId);
      }
      progress();
      if (capReached || result.nextPage == null) break;
      page = result.nextPage;
    }
    progress();
    if (repo.getScan(scan.id)?.status === "cancelled") return;
    if (touched.length) suggestDuplicates(repo, touched, now());
    if (failure) {
      const partial = counts.saved > 0;
      repo.setStatus(scan.id, partial ? "partially_completed" : "failed", { code: failure.code, error: failure.message, now: now() });
    } else if (capReached) {
      repo.setStatus(scan.id, "partially_completed", { code: "cap_reached", error: "Um teto de resultados, consultas ou custo foi atingido.", now: now() });
    } else {
      repo.setStatus(scan.id, "completed", { now: now() });
    }
  }

  return {
    /** Estimate shown to the person before any call (requests and cost). @param {string} providerId @param {any} area @param {string} segment */
    estimate(providerId, area, segment) {
      const p = byId.get(providerId);
      return p ? { ok: true, ...p.estimate(area, segment), license: p.license } : { ok: false };
    },
    /** Starts a pending scan in the background. @param {string} scanId */
    start(scanId) {
      const scan = repo.getScan(scanId);
      if (!scan || !byId.has(scan.provider) || !repo.setStatus(scanId, "running", { now: now() })) return null;
      const job = run(scan).catch((/** @type {any} */ error) => {
        repo.setStatus(scanId, "failed", { code: "internal_error", error: String(error?.message || error), now: now() });
      }).finally(() => running.delete(scanId));
      running.set(scanId, job);
      return job;
    },
    /** @param {string} scanId */
    cancel(scanId) {
      return repo.setStatus(scanId, "cancelled", { now: now() });
    },
    /** @param {string} scanId */
    whenDone(scanId) {
      return running.get(scanId) || Promise.resolve();
    },
    providers: () => providers.map((p) => ({ id: p.id, label: p.label || p.id, license: p.license })),
  };
}

module.exports = { createScanRunner };
