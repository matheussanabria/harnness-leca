// @ts-check
// Reads a chat SSE stream and survives the connection dropping (phone locks, app switch, network change).
// The server keeps the run alive and numbers every event (`seq`); on a drop or when the tab becomes visible
// again and the stream looks stalled, this reattaches with GET /api/chat/attach?from=<next seq> and skips events it
// already handled. A healthy stream is left alone when the tab returns. A hidden tab keeps reattaching (the network
// works in the background on desktop); only an offline browser waits.
// The user's stop button (outer signal) tells the server to abort the engine, because a dropped
// connection no longer does.

const MAX_REATTACH = 40;
const MAX_HIDDEN_TRIES = 100; // about 10 minutes at the slowest backoff
const RETRY_BASE_MS = 800;
const RETRY_MAX_MS = 6000;
/** No byte for this long when the tab returns: the reader may be a zombie, so reattach. */
export const STALE_AFTER_MS = 20000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Whether the tab returning to the foreground should drop the current reader.
 * @param {{ now: number, lastChunkAt: number, staleMs?: number }} p
 */
export function isStreamStale({ now, lastChunkAt, staleMs = STALE_AFTER_MS }) {
  return now - lastChunkAt > staleMs;
}

/** @param {string} runId */
function sendStop(runId) {
  try {
    void fetch("/api/chat/stop", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ runId }),
      keepalive: true,
    }).catch(() => {});
  } catch {}
}

/** Waits until the browser is online again (event driven: no polling timer, which hidden tabs throttle). */
function waitUntilOnline(signal) {
  const offline = () => typeof navigator !== "undefined" && navigator.onLine === false;
  if (!offline() || signal.aborted || typeof window === "undefined") return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      window.removeEventListener("online", done);
      signal.removeEventListener("abort", done);
      resolve(undefined);
    };
    window.addEventListener("online", done);
    signal.addEventListener("abort", done);
  });
}

/**
 * @param {{
 *   response: Response,
 *   signal: AbortSignal,
 *   onEvent: (data: any) => void,
 *   onReattach?: (attempt: number) => void,
 *   onRun?: (runId: string) => void,
 *   onReconnected?: () => void,
 * }} p  `response` is the first POST /api/chat response (already ok). onRun receives the server run id, which
 *   "Retomar" links to the new run (EP-23.04).
 */
export async function consumeChatStream({ response, signal, onEvent, onReattach, onRun, onReconnected }) {
  let runId = "";
  let nextSeq = 0;
  let terminal = false;
  let current = response;
  /** @type {AbortController | null} */
  let link = null;

  let lastChunkAt = Date.now();
  let fastReattach = false;

  const onUserAbort = () => { if (runId) sendStop(runId); link?.abort(); };
  signal.addEventListener("abort", onUserAbort, { once: true });
  // Coming back to the tab: the old reader may be a zombie that never errors. Drop it and reattach only if no
  // byte arrived for a while; a healthy stream keeps going and the redraw catches up by itself.
  const onVisible = () => {
    if (document.hidden || !runId || terminal) return;
    if (!isStreamStale({ now: Date.now(), lastChunkAt })) return;
    fastReattach = true;
    link?.abort();
  };
  document.addEventListener("visibilitychange", onVisible);

  /** @param {Response} res */
  async function pump(res, cut) {
    const reader = res.body.getReader();
    cut.addEventListener("abort", () => { reader.cancel().catch(() => {}); }, { once: true });
    const decoder = new TextDecoder("utf-8");
    let buffer = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) return;
      lastChunkAt = Date.now();
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = /** @type {string} */ (lines.pop());
      for (const line of lines) {
        if (!line.startsWith("data: ")) continue;
        const jsonStr = line.slice(6).trim();
        if (!jsonStr) continue;
        let data;
        try { data = JSON.parse(jsonStr); } catch { continue; }
        if (typeof data.seq === "number") {
          if (data.seq < nextSeq) continue;
          nextSeq = data.seq + 1;
        }
        if (data.type === "run" && data.runId) { runId = data.runId; onRun?.(runId); continue; }
        if (data.type === "done" || data.type === "error") terminal = true;
        onEvent(data);
      }
    }
  }

  try {
    let attempt = 0;
    let hiddenTries = 0;
    while (true) {
      link = new AbortController();
      // Aborting `link` cancels the reader (visibility return); the first fetch is also tied to the caller's signal.
      try {
        if (current) await pump(current, link.signal);
      } catch (err) {
        if (signal.aborted) throw err;
        // Anything else (network drop, our own visibility abort) falls through to a reattach.
      }
      if (signal.aborted) throw Object.assign(new Error("aborted"), { name: "AbortError" });
      if (terminal) return;
      if (!runId || attempt >= MAX_REATTACH || hiddenTries >= MAX_HIDDEN_TRIES) {
        throw new Error("A conexão com o servidor caiu antes do fim da resposta.");
      }
      // A hidden tab may be suspended by the OS (phone lock): its failures do not burn the retry budget.
      if (document.hidden) hiddenTries += 1; else attempt += 1;
      onReattach?.(Math.max(attempt, 1));
      await waitUntilOnline(signal);
      const wait = fastReattach ? 0 : Math.min(RETRY_BASE_MS * Math.max(attempt, 1), RETRY_MAX_MS);
      fastReattach = false;
      if (wait) await sleep(wait);
      if (signal.aborted) throw Object.assign(new Error("aborted"), { name: "AbortError" });
      try {
        const res = await fetch(`/api/chat/attach?runId=${encodeURIComponent(runId)}&from=${nextSeq}`, { signal: link.signal });
        if (res.status === 404) throw Object.assign(new Error("A execução expirou no servidor. Envie a mensagem de novo."), { fatal: true });
        if (!res.ok || !res.body) { current = null; continue; }
        current = res;
        onReconnected?.(); // EP-23.05: the "Reconectando" banner goes away
      } catch (err) {
        current = null;
        if (/** @type {any} */ (err)?.fatal) throw err;
        if (signal.aborted) throw err;
      }
    }
  } finally {
    signal.removeEventListener("abort", onUserAbort);
    document.removeEventListener("visibilitychange", onVisible);
  }
}
