// Loads ELK on demand, in a Web Worker: laying out 200 nodes takes about half a second (measured in
// docs/features/flow-layout), which would freeze the editor on the main thread. The ~1.6 MB engine is a separate
// chunk that is only fetched the first time someone organizes a flow. Browser only; Node tests inject the bundled ELK.
import type { ElkLike } from "./layout.ts";

let engine: Promise<ElkLike> | null = null;

export function loadElk(): Promise<ElkLike> {
  engine ??= Promise.all([import("elkjs/lib/elk-api.js"), import("elkjs/lib/elk-worker.min.js?url")]).then(
    ([api, worker]) => new api.default({ workerUrl: worker.default }),
  );
  return engine;
}
