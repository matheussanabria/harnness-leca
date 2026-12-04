// @ts-check
"use strict";
/**
 * A call to a local engine that cannot hang forever (EP-30.20): it ends on a timeout or on the caller's abort signal, and
 * the signal handed to the call is aborted so a child process can be stopped.
 */

class BoundedCallError extends Error {
  /** @param {"engine_timeout" | "narration_cancelled"} code */
  constructor(code) {
    super(code === "engine_timeout" ? "The local engine took too long." : "The narration was cancelled.");
    this.code = code;
  }
}

/**
 * @template T
 * @param {(signal: AbortSignal) => Promise<T>} call @param {{ timeoutMs: number, signal?: AbortSignal }} limits @returns {Promise<T>}
 */
function boundedCall(call, { timeoutMs, signal }) {
  if (signal?.aborted) return Promise.reject(new BoundedCallError("narration_cancelled"));
  const own = new AbortController();
  return new Promise((resolve, reject) => {
    const stop = (/** @type {"engine_timeout" | "narration_cancelled"} */ code) => { done(); reject(new BoundedCallError(code)); own.abort(); };
    const onAbort = () => stop("narration_cancelled");
    const timer = setTimeout(() => stop("engine_timeout"), timeoutMs);
    const done = () => { clearTimeout(timer); signal?.removeEventListener("abort", onAbort); };
    signal?.addEventListener("abort", onAbort, { once: true });
    Promise.resolve().then(() => call(own.signal)).then((value) => { done(); resolve(value); }, (err) => { done(); reject(err); });
  });
}

module.exports = { boundedCall, BoundedCallError };
