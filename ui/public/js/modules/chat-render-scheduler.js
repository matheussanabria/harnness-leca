// @ts-check
// Coalesces chat redraws while an answer streams. Every text chunk used to rebuild the whole history; now chunks only
// mark the chat dirty and one redraw runs per animation frame. A hidden tab gets no frames and nobody sees the redraw,
// so it does no work at all and redraws once, with the latest state, when the tab comes back.

/**
 * @param {() => void} render
 * @param {{ raf?: (cb: () => void) => number, caf?: (handle: number) => void, isHidden?: () => boolean }} [env] injectable for tests
 */
export function createRenderScheduler(render, env = {}) {
  const raf = env.raf || ((cb) => requestAnimationFrame(cb));
  const caf = env.caf || ((handle) => cancelAnimationFrame(handle));
  const isHidden = env.isHidden || (() => typeof document !== "undefined" && document.hidden);
  /** @type {number | null} */
  let handle = null;
  let dirty = false;

  function run() {
    handle = null;
    dirty = false;
    render();
  }

  return {
    /** Marks the chat dirty; the redraw runs on the next frame (never while the tab is hidden). */
    schedule() {
      dirty = true;
      if (handle === null && !isHidden()) handle = raf(run);
    },
    /** Call when the tab becomes visible: redraws once if something changed while it was hidden. */
    onVisible() {
      if (dirty && handle === null && !isHidden()) handle = raf(run);
    },
    /** Drops the pending redraw (the caller is about to redraw synchronously, e.g. when the answer ends). */
    cancel() {
      if (handle !== null) { caf(handle); handle = null; }
      dirty = false;
    },
    get pending() { return dirty; },
  };
}

/** @type {ReturnType<typeof createRenderScheduler> | null} */
let shared = null;

async function sharedScheduler() {
  if (shared) return shared;
  const { renderChatHistory } = await import("./chat-render.js");
  shared = createRenderScheduler(() => renderChatHistory());
  if (typeof document !== "undefined") document.addEventListener("visibilitychange", () => shared?.onVisible());
  return shared;
}

/** Streaming handlers call this instead of `renderChatHistory()`: at most one redraw per frame. */
export function scheduleChatRender() {
  if (shared) return shared.schedule();
  void sharedScheduler().then((s) => s.schedule());
}

/** Call right before the final synchronous redraw of an answer: the one waiting for a frame is no longer needed. */
export function cancelChatRender() {
  shared?.cancel();
}
